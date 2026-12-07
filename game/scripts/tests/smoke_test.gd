extends SceneTree

## Headless logic smoke test (no rendering). Run:
## godot4 --headless --path game --script res://scripts/tests/smoke_test.gd

func _init() -> void:
	call_deferred("_run")


func _run() -> void:
	var room_script: GDScript = load("res://scripts/server/room_server.gd") as GDScript
	var room: Node = room_script.new() as Node
	root.add_child(room)

	var ws := WebSocketMultiplayerPeer.new()
	var err := ws.create_server(19050)
	if err != OK:
		push_error("Failed to create test server: %s" % err)
		quit(1)
		return
	root.multiplayer.multiplayer_peer = ws

	room.call("on_hello", 1, "Tester", true)
	var players: Dictionary = room.get("players")
	if players.size() < 5:
		push_error("Practice bots not filled")
		quit(1)
		return

	room.call("on_start", 1)
	if str(room.get("phase")) != "day":
		push_error("Expected day phase, got %s" % room.get("phase"))
		quit(1)
		return

	players = room.get("players")
	var wolf_count := 0
	for id in players.keys():
		if players[id]["role"] == "werewolf":
			wolf_count += 1
	if wolf_count < 1:
		push_error("No werewolves assigned")
		quit(1)
		return

	room.call("_gather_campfire")
	room.call("_set_phase", "campfire_vote", 1.0)
	players = room.get("players")
	var alive: Array = []
	for id in players.keys():
		if players[id]["alive"]:
			alive.append(id)
	var target: int = int(alive[0])
	var votes: Dictionary = room.get("votes")
	for id in alive:
		votes[id] = target if int(id) != target else 0
	room.set("votes", votes)
	room.call("_resolve_vote")

	var phase := str(room.get("phase"))
	if phase != "campfire_defense" and phase != "night":
		push_error("Vote did not resolve cleanly, phase=%s" % phase)
		quit(1)
		return

	print("SMOKE_OK phase=%s players=%s wolves=%s" % [phase, players.size(), wolf_count])
	quit(0)
