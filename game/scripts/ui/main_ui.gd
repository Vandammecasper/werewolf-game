extends CanvasLayer

const PHASE_LABELS := {
	"lobby": "Lobby",
	"day": "Dag",
	"campfire_vote": "Kampvuur — stemmen",
	"campfire_defense": "Verdediging",
	"campfire_verdict": "Schuldig of onschuldig?",
	"night": "Nacht",
	"morning": "Ochtend",
	"ended": "Einde",
}

var _state: Dictionary = {}
var _move_dir: Vector2 = Vector2.ZERO
var _toast_time: float = 0.0

@onready var home: Control = $Home
@onready var lobby: Control = $Lobby
@onready var hud: Control = $HUD
@onready var name_edit: LineEdit = $Home/Panel/VBox/NameEdit
@onready var address_edit: LineEdit = $Home/Panel/VBox/AddressEdit
@onready var toast_label: Label = $Toast
@onready var phase_label: Label = $HUD/TopBar/PhaseLabel
@onready var role_label: Label = $HUD/TopBar/RoleLabel
@onready var message_label: Label = $HUD/Message
@onready var timer_label: Label = $HUD/TopBar/TimerLabel
@onready var lobby_list: ItemList = $Lobby/Panel/VBox/PlayerList
@onready var lobby_code: Label = $Lobby/Panel/VBox/CodeLabel
@onready var start_btn: Button = $Lobby/Panel/VBox/StartBtn
@onready var joystick: Control = $HUD/Joystick
@onready var action_btn: Button = $HUD/ActionBtn
@onready var emote_box: VBoxContainer = $HUD/EmoteBox
@onready var vote_panel: PanelContainer = $HUD/VotePanel
@onready var vote_list: VBoxContainer = $HUD/VotePanel/Margin/VBox/VoteList
@onready var verdict_panel: PanelContainer = $HUD/VerdictPanel
@onready var night_panel: PanelContainer = $HUD/NightPanel
@onready var night_list: VBoxContainer = $HUD/NightPanel/Margin/VBox/HouseList
@onready var result_panel: PanelContainer = $HUD/ResultPanel
@onready var result_label: Label = $HUD/ResultPanel/Margin/VBox/ResultLabel

func _ready() -> void:
	name_edit.text = Session.player_name
	address_edit.text = "%s:%s" % [Session.server_address, Session.server_port]
	Net.state_updated.connect(_on_state)
	Net.toast.connect(_show_toast)
	Net.connection_changed.connect(_on_connection)
	joystick.direction_changed.connect(_on_joystick_dir)
	$Home/Panel/VBox/PracticeBtn.pressed.connect(_on_practice)
	$Home/Panel/VBox/HostBtn.pressed.connect(_on_host)
	$Home/Panel/VBox/JoinBtn.pressed.connect(_on_join)
	start_btn.pressed.connect(func(): Net.send_start())
	$Lobby/Panel/VBox/LeaveBtn.pressed.connect(_leave)
	action_btn.pressed.connect(_on_action)
	$HUD/VerdictPanel/Margin/VBox/GuiltyBtn.pressed.connect(func(): Net.send_verdict(true))
	$HUD/VerdictPanel/Margin/VBox/InnocentBtn.pressed.connect(func(): Net.send_verdict(false))
	$HUD/ResultPanel/Margin/VBox/AgainBtn.pressed.connect(_leave)
	_show_home()


func _process(delta: float) -> void:
	if _toast_time > 0.0:
		_toast_time -= delta
		if _toast_time <= 0.0:
			toast_label.visible = false
	var phase := str(_state.get("phase", ""))
	if phase == "day" or (phase == "night" and str(_state.get("my_role", "")) == "werewolf"):
		var kb := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
		var dir := _move_dir if _move_dir.length() > 0.05 else kb
		if dir.length() > 0.05:
			Net.send_input(dir)
	_update_timer_label()


func _on_joystick_dir(d: Vector2) -> void:
	_move_dir = d


func _show_home() -> void:
	home.visible = true
	lobby.visible = false
	hud.visible = false


func _show_lobby() -> void:
	home.visible = false
	lobby.visible = true
	hud.visible = false


func _show_hud() -> void:
	home.visible = false
	lobby.visible = false
	hud.visible = true


func _on_practice() -> void:
	_store_session()
	Session.practice_mode = true
	if Net.host_local(Session.server_port) != OK:
		return
	# Ensure room server exists in tree
	await get_tree().process_frame
	Net.send_hello(Session.player_name, true)
	_show_lobby()


func _on_host() -> void:
	_store_session()
	Session.practice_mode = false
	if Net.host_local(Session.server_port) != OK:
		return
	await get_tree().process_frame
	Net.send_hello(Session.player_name, false)
	_show_lobby()


func _on_join() -> void:
	_store_session()
	Session.practice_mode = false
	var parts := address_edit.text.strip_edges().split(":")
	var host := parts[0] if parts.size() > 0 else "127.0.0.1"
	var port := int(parts[1]) if parts.size() > 1 else 9050
	Session.server_address = host
	Session.server_port = port
	if Net.join(host, port) != OK:
		return
	await Net.connection_changed
	if Net.connected:
		Net.send_hello(Session.player_name, false)
		_show_lobby()


func _store_session() -> void:
	Session.player_name = name_edit.text.strip_edges()
	if Session.player_name == "":
		Session.player_name = "Speler"


func _leave() -> void:
	Net.disconnect_game()
	_state = {}
	_show_home()


func _on_connection(connected: bool) -> void:
	if not connected and not home.visible:
		_show_home()


func _on_state(state: Dictionary) -> void:
	# Ignore empty pre-session broadcasts.
	if state.is_empty():
		return
	if not state.has("players"):
		return
	_state = state
	var phase := str(state.get("phase", "lobby"))
	if phase == "lobby":
		_show_lobby()
		_refresh_lobby()
	else:
		_show_hud()
		_refresh_hud()


func _refresh_lobby() -> void:
	lobby_list.clear()
	for p in _state.get("players", []):
		var mark := " (host)" if p.get("is_host", false) else ""
		var bot := " [bot]" if p.get("is_bot", false) else ""
		lobby_list.add_item("%s%s%s" % [p["name"], mark, bot])
	lobby_code.text = "Practice" if _state.get("practice", false) else "Host poort %s" % Session.server_port
	var me_id := int(_state.get("my_id", 1))
	var am_host := false
	for p in _state.get("players", []):
		if int(p["id"]) == me_id and p.get("is_host", false):
			am_host = true
	start_btn.visible = am_host
	start_btn.text = "Start ronde" if not _state.get("practice", false) else "Start practice"


func _refresh_hud() -> void:
	var phase := str(_state.get("phase", ""))
	phase_label.text = PHASE_LABELS.get(phase, phase)
	var role := str(_state.get("my_role", ""))
	if role == "werewolf":
		role_label.text = "Rol: Weerwolf"
		role_label.modulate = Color("c45c26")
	elif role == "villager":
		role_label.text = "Rol: Dorpeling"
		role_label.modulate = Color("2a9d8f")
	else:
		role_label.text = ""
	message_label.text = str(_state.get("message", ""))
	joystick.visible = phase == "day" or (phase == "night" and role == "werewolf")
	action_btn.visible = phase == "day" or phase == "night"
	action_btn.text = "Naar huis" if phase != "night" or role != "werewolf" else "Kies huis"
	_rebuild_emotes(phase)
	_rebuild_votes(phase)
	_rebuild_verdict(phase)
	_rebuild_night(phase)
	_rebuild_result(phase)


func _update_timer_label() -> void:
	var ends := float(_state.get("phase_ends_at", 0.0))
	if ends <= 0.0:
		timer_label.text = ""
		return
	var left := int(ceil(ends - float(_state.get("server_time", Time.get_unix_time_from_system()))))
	# Prefer live clock
	left = int(ceil(ends - Time.get_unix_time_from_system()))
	timer_label.text = "%ss" % max(left, 0)


func _rebuild_emotes(phase: String) -> void:
	for c in emote_box.get_children():
		c.queue_free()
	emote_box.visible = phase == "day" or phase == "campfire_vote" or phase == "campfire_defense"
	if not emote_box.visible:
		return
	for text in _state.get("emotes", []):
		var b := Button.new()
		b.text = str(text)
		b.custom_minimum_size = Vector2(0, 40)
		var captured := str(text)
		b.pressed.connect(func(): Net.send_emote(captured))
		emote_box.add_child(b)


func _rebuild_votes(phase: String) -> void:
	vote_panel.visible = phase == "campfire_vote"
	for c in vote_list.get_children():
		c.queue_free()
	if not vote_panel.visible:
		return
	var skip := Button.new()
	skip.text = "Skip (niemand)"
	skip.pressed.connect(func(): Net.send_vote(0))
	vote_list.add_child(skip)
	var my_id := int(_state.get("my_id", 0))
	for p in _state.get("players", []):
		if not p.get("alive", true):
			continue
		if int(p["id"]) == my_id:
			continue
		var b := Button.new()
		b.text = "Stem op %s" % p["name"]
		var tid := int(p["id"])
		b.pressed.connect(func(): Net.send_vote(tid))
		vote_list.add_child(b)
	# Show open tallies
	var votes: Dictionary = _state.get("votes", {})
	if votes.size() > 0:
		var tally := Label.new()
		tally.text = "Open stemmen: %s" % _format_votes(votes)
		vote_list.add_child(tally)


func _format_votes(votes: Dictionary) -> String:
	var names: Dictionary = {}
	for p in _state.get("players", []):
		names[int(p["id"])] = str(p["name"])
	var parts: PackedStringArray = []
	for voter in votes.keys():
		var t: int = int(votes[voter])
		var tn: String = "skip" if t == 0 else str(names.get(t, str(t)))
		parts.append("%s→%s" % [str(names.get(int(voter), str(voter))), tn])
	return ", ".join(parts)


func _rebuild_verdict(phase: String) -> void:
	verdict_panel.visible = phase == "campfire_verdict"
	if phase == "campfire_defense":
		message_label.text = str(_state.get("message", ""))


func _rebuild_night(phase: String) -> void:
	var role := str(_state.get("my_role", ""))
	night_panel.visible = phase == "night" and role == "werewolf"
	for c in night_list.get_children():
		c.queue_free()
	if not night_panel.visible:
		return
	for h in _state.get("houses", []):
		var b := Button.new()
		b.text = "Val %s aan" % h["name"]
		var hid := int(h["id"])
		b.pressed.connect(func(): Net.send_night_pick(hid))
		night_list.add_child(b)


func _rebuild_result(phase: String) -> void:
	result_panel.visible = phase == "ended"
	if not result_panel.visible:
		return
	var w := str(_state.get("winner", ""))
	if w == "villagers":
		result_label.text = "Dorpelingen winnen!\n%s" % _state.get("message", "")
	else:
		result_label.text = "Weerwolven winnen!\n%s" % _state.get("message", "")


func _on_action() -> void:
	var phase := str(_state.get("phase", ""))
	var role := str(_state.get("my_role", ""))
	if phase == "night" and role == "werewolf":
		night_panel.visible = true
		return
	# Enter nearest house
	var me := _my_player()
	if me.is_empty():
		return
	var best_id := -1
	var best_d := 999.0
	for h in _state.get("houses", []):
		var d := Vector2(float(me["x"]) - float(h["x"]), float(me["z"]) - float(h["z"])).length()
		if d < best_d:
			best_d = d
			best_id = int(h["id"])
	if best_id >= 0 and best_d < 4.0:
		Net.send_enter_house(best_id)
	else:
		_show_toast("Ga dichter bij een huisdeur staan.")


func _my_player() -> Dictionary:
	var my_id := int(_state.get("my_id", 0))
	for p in _state.get("players", []):
		if int(p["id"]) == my_id:
			return p
	return {}


func _show_toast(msg: String) -> void:
	toast_label.text = msg
	toast_label.visible = true
	_toast_time = 3.0
