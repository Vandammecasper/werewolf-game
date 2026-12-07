extends Node
class_name RoomServer

## Authoritative room: day → campfire → night → morning.

const DAY_SECONDS := 75.0
const VOTE_SECONDS := 40.0
const DEFENSE_SECONDS := 12.0
const VERDICT_SECONDS := 15.0
const NIGHT_SECONDS := 35.0
const MORNING_SECONDS := 10.0
const MOVE_SPEED := 5.5
const MAP_RADIUS := 22.0

const HOUSES := [
	{"id": 0, "name": "Taverne", "pos": Vector3(-10, 0, -8)},
	{"id": 1, "name": "Smederij", "pos": Vector3(10, 0, -8)},
	{"id": 2, "name": "Kapel", "pos": Vector3(-10, 0, 8)},
	{"id": 3, "name": "Molen", "pos": Vector3(10, 0, 8)},
	{"id": 4, "name": "Boerderij", "pos": Vector3(0, 0, -12)},
	{"id": 5, "name": "Wachttoren", "pos": Vector3(0, 0, 12)},
]

const EMOTES := [
	"Ik wantrouw hem.",
	"Ik was bij de taverne.",
	"Volg mij.",
	"Ik ben onschuldig.",
	"Die sporen kloppen niet.",
]

var players: Dictionary = {} # peer_id -> Dictionary
var phase: String = "lobby"
var phase_ends_at: float = 0.0
var accused_id: int = 0
var votes: Dictionary = {} # voter_id -> target_id
var verdicts: Dictionary = {} # voter_id -> bool guilty
var night_picks: Dictionary = {} # wolf_id -> house_id
var last_victim_id: int = 0
var last_victim_will: String = ""
var winner: String = ""
var message: String = ""
var practice: bool = false
var bot_counter: int = 0
var _tick_accum: float = 0.0
var active: bool = false

func _ready() -> void:
	add_to_group("room_server")
	set_process(true)


func _process(delta: float) -> void:
	if not active:
		return
	if not multiplayer.has_multiplayer_peer():
		return
	if not multiplayer.is_server():
		return
	# Ignore Godot's default OfflineMultiplayerPeer until a real host session starts.
	var peer := multiplayer.multiplayer_peer
	if peer == null or peer is OfflineMultiplayerPeer:
		return
	_tick_accum += delta
	_update_bots(delta)
	_update_phase()
	if _tick_accum >= 0.05:
		_tick_accum = 0.0
		broadcast_state()


## Called from Net RPC stubs / local host path.
func on_hello(peer_id: int, player_name: String, want_practice: bool) -> void:
	active = true
	if phase != "lobby" and not players.has(peer_id):
		Net.s_toast.rpc_id(peer_id, "Spel is al bezig.")
		return
	practice = want_practice or practice
	var color_idx := players.size() % Session.COLORS.size()
	players[peer_id] = {
		"id": peer_id,
		"name": player_name.strip_edges().substr(0, 16) if player_name.strip_edges() != "" else "Speler",
		"color": Session.COLORS[color_idx].to_html(false),
		"x": randf_range(-3, 3),
		"z": randf_range(-3, 3),
		"alive": true,
		"role": "",
		"is_bot": false,
		"is_host": peer_id == 1,
		"house_id": -1,
		"emote": "",
		"emote_until": 0.0,
		"will": "Ik speelde eerlijk.",
	}
	if practice:
		_ensure_bots(5)
	message = "%s is toegetreden." % players[peer_id]["name"]
	broadcast_state()


func on_start(peer_id: int) -> void:
	if phase != "lobby":
		return
	if not players.has(peer_id) or not players[peer_id].get("is_host", false):
		return
	var humans := _human_count()
	if practice:
		_ensure_bots(5)
	elif humans < 4:
		Net.s_toast.rpc_id(peer_id, "Minimaal 4 spelers nodig (of kies Practice).")
		return
	_begin_game()


func on_input(peer_id: int, dir_x: float, dir_z: float) -> void:
	if not players.has(peer_id):
		return
	var p: Dictionary = players[peer_id]
	if not p["alive"]:
		return
	if phase != "day" and phase != "night":
		return
	# Villagers freeze at night once in a house; wolves may move at night.
	if phase == "night" and p["role"] != "werewolf" and int(p["house_id"]) >= 0:
		return
	if phase == "night" and p["role"] != "werewolf":
		# villagers may still walk to a house
		pass
	var dir := Vector2(dir_x, dir_z)
	if dir.length() > 1.0:
		dir = dir.normalized()
	if dir.length() < 0.05:
		return
	var dt := 0.05
	p["x"] = clampf(float(p["x"]) + dir.x * MOVE_SPEED * dt, -MAP_RADIUS, MAP_RADIUS)
	p["z"] = clampf(float(p["z"]) + dir.y * MOVE_SPEED * dt, -MAP_RADIUS, MAP_RADIUS)
	players[peer_id] = p


func on_emote(peer_id: int, text: String) -> void:
	if not players.has(peer_id):
		return
	if phase != "day" and phase != "campfire_vote" and phase != "campfire_defense":
		return
	var clean := text.strip_edges().substr(0, 48)
	if clean == "":
		return
	players[peer_id]["emote"] = clean
	players[peer_id]["emote_until"] = Time.get_unix_time_from_system() + 4.0
	broadcast_state()


func on_vote(peer_id: int, target_id: int) -> void:
	if phase != "campfire_vote":
		return
	if not players.has(peer_id) or not players[peer_id]["alive"]:
		return
	if target_id != 0 and (not players.has(target_id) or not players[target_id]["alive"]):
		return
	votes[peer_id] = target_id
	broadcast_state()


func on_verdict(peer_id: int, guilty: bool) -> void:
	if phase != "campfire_verdict":
		return
	if not players.has(peer_id) or not players[peer_id]["alive"]:
		return
	if peer_id == accused_id:
		return
	verdicts[peer_id] = guilty
	broadcast_state()


func on_night_pick(peer_id: int, house_id: int) -> void:
	if phase != "night":
		return
	if not players.has(peer_id) or not players[peer_id]["alive"]:
		return
	if players[peer_id]["role"] != "werewolf":
		return
	if house_id < 0 or house_id >= HOUSES.size():
		return
	night_picks[peer_id] = house_id
	broadcast_state()


func on_enter_house(peer_id: int, house_id: int) -> void:
	if phase != "day" and phase != "night":
		return
	if not players.has(peer_id) or not players[peer_id]["alive"]:
		return
	if house_id < 0 or house_id >= HOUSES.size():
		return
	var house: Dictionary = HOUSES[house_id]
	var hx: float = house["pos"].x
	var hz: float = house["pos"].z
	var p: Dictionary = players[peer_id]
	var dist := Vector2(float(p["x"]) - hx, float(p["z"]) - hz).length()
	if dist > 3.5:
		return
	p["house_id"] = house_id
	p["x"] = hx
	p["z"] = hz
	players[peer_id] = p
	broadcast_state()


func _begin_game() -> void:
	winner = ""
	votes.clear()
	verdicts.clear()
	night_picks.clear()
	last_victim_id = 0
	_assign_roles()
	for id in players.keys():
		players[id]["alive"] = true
		players[id]["house_id"] = -1
		players[id]["x"] = randf_range(-4, 4)
		players[id]["z"] = randf_range(-4, 4)
	_set_phase("day", DAY_SECONDS)
	message = "De dag breekt aan. Zoek aanwijzingen in het dorp."
	broadcast_state()


func _assign_roles() -> void:
	var ids: Array = players.keys()
	ids.shuffle()
	var wolf_count := 1
	if ids.size() >= 6:
		wolf_count = 2
	if ids.size() >= 8:
		wolf_count = 2
	for i in ids.size():
		players[ids[i]]["role"] = "werewolf" if i < wolf_count else "villager"


func _set_phase(new_phase: String, duration: float) -> void:
	phase = new_phase
	phase_ends_at = Time.get_unix_time_from_system() + duration


func _update_phase() -> void:
	if phase == "lobby" or phase == "ended":
		return
	var now := Time.get_unix_time_from_system()
	# Clear expired emotes
	for id in players.keys():
		if float(players[id].get("emote_until", 0.0)) < now:
			players[id]["emote"] = ""

	if now < phase_ends_at:
		# Early resolve when everyone voted
		if phase == "campfire_vote" and _all_alive_voted():
			_resolve_vote()
		elif phase == "campfire_verdict" and _all_alive_verdicted():
			_resolve_verdict()
		elif phase == "night" and _wolves_all_picked():
			_resolve_night()
		return

	match phase:
		"day":
			_gather_campfire()
			_set_phase("campfire_vote", VOTE_SECONDS)
			message = "Kampvuur: stem openlijk op wie je verdenkt. Skip = stem op niemand."
		"campfire_vote":
			_resolve_vote()
		"campfire_defense":
			_set_phase("campfire_verdict", VERDICT_SECONDS)
			message = "Schuldig of onschuldig?"
		"campfire_verdict":
			_resolve_verdict()
		"night":
			_resolve_night()
		"morning":
			if _check_win():
				return
			_set_phase("day", DAY_SECONDS)
			message = "Een nieuwe dag. Wie liegt er?"


func _gather_campfire() -> void:
	votes.clear()
	verdicts.clear()
	accused_id = 0
	for id in players.keys():
		if players[id]["alive"]:
			players[id]["x"] = randf_range(-2.5, 2.5)
			players[id]["z"] = randf_range(-2.5, 2.5)
			players[id]["house_id"] = -1


func _all_alive_voted() -> bool:
	for id in players.keys():
		if players[id]["alive"] and not votes.has(id):
			return false
	return players.size() > 0


func _all_alive_verdicted() -> bool:
	for id in players.keys():
		if players[id]["alive"] and id != accused_id and not verdicts.has(id):
			return false
	return true


func _wolves_all_picked() -> bool:
	for id in players.keys():
		if players[id]["alive"] and players[id]["role"] == "werewolf" and not night_picks.has(id):
			return false
	return true


func _resolve_vote() -> void:
	var tally: Dictionary = {}
	for voter in votes.keys():
		var t: int = int(votes[voter])
		if t == 0:
			continue
		tally[t] = int(tally.get(t, 0)) + 1
	var best_id := 0
	var best_count := 0
	var tie := false
	for t in tally.keys():
		var c: int = int(tally[t])
		if c > best_count:
			best_count = c
			best_id = int(t)
			tie = false
		elif c == best_count:
			tie = true
	if best_id == 0 or tie or best_count == 0:
		message = "Geen duidelijke beschuldiging. De nacht valt."
		_start_night()
		return
	accused_id = best_id
	_set_phase("campfire_defense", DEFENSE_SECONDS)
	message = "%s mag zich verdedigen." % players[accused_id]["name"]
	if players[accused_id].get("is_bot", false):
		players[accused_id]["emote"] = "Ik zweer dat ik een dorpeling ben!"
		players[accused_id]["emote_until"] = Time.get_unix_time_from_system() + 10.0
	broadcast_state()


func _resolve_verdict() -> void:
	var guilty_votes := 0
	var innocent_votes := 0
	for id in verdicts.keys():
		if bool(verdicts[id]):
			guilty_votes += 1
		else:
			innocent_votes += 1
	if accused_id != 0 and guilty_votes > innocent_votes and players.has(accused_id):
		players[accused_id]["alive"] = false
		var role: String = players[accused_id]["role"]
		message = "%s is verbannen… het was een %s." % [
			players[accused_id]["name"],
			"weerwolf" if role == "werewolf" else "dorpeling",
		]
		if _check_win():
			return
	else:
		message = "De beschuldigde mag blijven. De nacht valt."
	_start_night()


func _start_night() -> void:
	night_picks.clear()
	accused_id = 0
	# Auto-bed villagers who already stand near a house; others need to enter.
	for id in players.keys():
		if not players[id]["alive"]:
			continue
		if players[id]["role"] == "werewolf":
			players[id]["house_id"] = -1
		elif int(players[id]["house_id"]) < 0:
			# Assign random house for MVP convenience if far from all
			var nearest := _nearest_house(float(players[id]["x"]), float(players[id]["z"]))
			if nearest["dist"] < 4.0:
				players[id]["house_id"] = nearest["id"]
			else:
				players[id]["house_id"] = nearest["id"]
				players[id]["x"] = HOUSES[nearest["id"]]["pos"].x
				players[id]["z"] = HOUSES[nearest["id"]]["pos"].z
	_set_phase("night", NIGHT_SECONDS)
	message = "Nacht. Dorpelingen schuilen. Weerwolven kiezen een huis."
	broadcast_state()


func _nearest_house(x: float, z: float) -> Dictionary:
	var best_id := 0
	var best_d := INF
	for h in HOUSES:
		var d := Vector2(x - h["pos"].x, z - h["pos"].z).length()
		if d < best_d:
			best_d = d
			best_id = h["id"]
	return {"id": best_id, "dist": best_d}


func _resolve_night() -> void:
	var house_tally: Dictionary = {}
	for wolf_id in night_picks.keys():
		var hid: int = int(night_picks[wolf_id])
		house_tally[hid] = int(house_tally.get(hid, 0)) + 1
	# Bots auto-pick if missing
	for id in players.keys():
		if players[id]["alive"] and players[id]["role"] == "werewolf" and players[id].get("is_bot", false) and not night_picks.has(id):
			var hid := randi() % HOUSES.size()
			night_picks[id] = hid
			house_tally[hid] = int(house_tally.get(hid, 0)) + 1

	var target_house := -1
	var best := 0
	for hid in house_tally.keys():
		if int(house_tally[hid]) > best:
			best = int(house_tally[hid])
			target_house = int(hid)

	last_victim_id = 0
	last_victim_will = ""
	if target_house >= 0:
		var candidates: Array = []
		for id in players.keys():
			var p: Dictionary = players[id]
			if p["alive"] and p["role"] != "werewolf" and int(p["house_id"]) == target_house:
				candidates.append(id)
		if candidates.size() > 0:
			candidates.shuffle()
			last_victim_id = int(candidates[0])
			players[last_victim_id]["alive"] = false
			last_victim_will = str(players[last_victim_id].get("will", ""))
			message = "Bij de %s viel een schaduw…" % HOUSES[target_house]["name"]
		else:
			message = "De wolven kozen de %s, maar niemand sliep daar." % HOUSES[target_house]["name"]
	else:
		message = "De wolven joegen tevergeefs."

	if _check_win():
		return
	_set_phase("morning", MORNING_SECONDS)
	if last_victim_id != 0:
		message = "%s overleefde de nacht niet. Laatste woorden: \"%s\"" % [
			players[last_victim_id]["name"], last_victim_will
		]
	broadcast_state()


func _check_win() -> bool:
	var wolves := 0
	var village := 0
	for id in players.keys():
		if not players[id]["alive"]:
			continue
		if players[id]["role"] == "werewolf":
			wolves += 1
		else:
			village += 1
	if wolves == 0:
		winner = "villagers"
		phase = "ended"
		phase_ends_at = 0
		message = "Het dorp is veilig. De dorpelingen winnen!"
		broadcast_state()
		return true
	if wolves >= village:
		winner = "werewolves"
		phase = "ended"
		phase_ends_at = 0
		message = "De wolven overheersen het dorp…"
		broadcast_state()
		return true
	return false


func _human_count() -> int:
	var n := 0
	for id in players.keys():
		if not players[id].get("is_bot", false):
			n += 1
	return n


func _ensure_bots(total_players: int) -> void:
	while players.size() < total_players:
		bot_counter += 1
		var bot_id := 1000 + bot_counter
		var color_idx := players.size() % Session.COLORS.size()
		players[bot_id] = {
			"id": bot_id,
			"name": "Bot %s" % bot_counter,
			"color": Session.COLORS[color_idx].to_html(false),
			"x": randf_range(-6, 6),
			"z": randf_range(-6, 6),
			"alive": true,
			"role": "",
			"is_bot": true,
			"is_host": false,
			"house_id": -1,
			"emote": "",
			"emote_until": 0.0,
			"will": "Vertrouw de rustige stemmen.",
		}


func _update_bots(delta: float) -> void:
	if phase != "day" and phase != "night" and phase != "campfire_vote" and phase != "campfire_verdict":
		return
	for id in players.keys():
		var p: Dictionary = players[id]
		if not p.get("is_bot", false) or not p["alive"]:
			continue
		if phase == "day":
			# Wander
			p["x"] = clampf(float(p["x"]) + randf_range(-1, 1) * MOVE_SPEED * delta * 0.4, -MAP_RADIUS, MAP_RADIUS)
			p["z"] = clampf(float(p["z"]) + randf_range(-1, 1) * MOVE_SPEED * delta * 0.4, -MAP_RADIUS, MAP_RADIUS)
			players[id] = p
			if randf() < delta * 0.05:
				p["emote"] = EMOTES[randi() % EMOTES.size()]
				p["emote_until"] = Time.get_unix_time_from_system() + 3.0
				players[id] = p
		elif phase == "campfire_vote" and not votes.has(id):
			if randf() < delta * 0.35:
				var alive_ids: Array = []
				for oid in players.keys():
					if players[oid]["alive"] and oid != id:
						alive_ids.append(oid)
				if alive_ids.size() > 0 and randf() > 0.2:
					votes[id] = alive_ids[randi() % alive_ids.size()]
				else:
					votes[id] = 0
		elif phase == "campfire_verdict" and id != accused_id and not verdicts.has(id):
			if randf() < delta * 0.4:
				verdicts[id] = randf() > 0.45
		elif phase == "night" and p["role"] == "werewolf" and not night_picks.has(id):
			if randf() < delta * 0.4:
				night_picks[id] = randi() % HOUSES.size()


func build_state_for(peer_id: int) -> Dictionary:
	var list: Array = []
	for id in players.keys():
		var p: Dictionary = players[id]
		var entry := {
			"id": id,
			"name": p["name"],
			"color": p["color"],
			"x": p["x"],
			"z": p["z"],
			"alive": p["alive"],
			"is_bot": p["is_bot"],
			"is_host": p["is_host"],
			"house_id": p["house_id"],
			"emote": p["emote"],
		}
		# Role only for self, or if dead/ended, or wolves see fellow wolves
		var show_role := false
		if id == peer_id:
			show_role = true
		elif phase == "ended":
			show_role = true
		elif not p["alive"] and phase == "morning":
			show_role = false
		elif players.has(peer_id) and players[peer_id]["role"] == "werewolf" and p["role"] == "werewolf":
			show_role = true
		if show_role:
			entry["role"] = p["role"]
		list.append(entry)

	var my_role := ""
	if players.has(peer_id):
		my_role = players[peer_id]["role"]

	return {
		"phase": phase,
		"phase_ends_at": phase_ends_at,
		"players": list,
		"houses": HOUSES.map(func(h): return {"id": h["id"], "name": h["name"], "x": h["pos"].x, "z": h["pos"].z}),
		"accused_id": accused_id,
		"votes": votes.duplicate(),
		"verdicts": verdicts.duplicate(),
		"night_picks": night_picks.duplicate() if my_role == "werewolf" or phase == "ended" else {},
		"last_victim_id": last_victim_id,
		"last_victim_will": last_victim_will,
		"winner": winner,
		"message": message,
		"my_id": peer_id,
		"my_role": my_role,
		"practice": practice,
		"emotes": EMOTES,
		"server_time": Time.get_unix_time_from_system(),
	}


func broadcast_state() -> void:
	if not multiplayer.is_server():
		return
	for id in multiplayer.get_peers():
		Net.s_state.rpc_id(id, build_state_for(id))
	# Also update host local view
	var local := build_state_for(1)
	Net.last_state = local
	Net.state_updated.emit(local)


func remove_peer(peer_id: int) -> void:
	if players.has(peer_id) and not players[peer_id].get("is_bot", false):
		players.erase(peer_id)
		broadcast_state()
