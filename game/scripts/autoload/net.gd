extends Node

## Client multiplayer bridge. Server authority lives in RoomServer.

signal state_updated(state: Dictionary)
signal connection_changed(connected: bool)
signal toast(message: String)

var peer: MultiplayerPeer
var last_state: Dictionary = {}
var my_id: int = 0
var connected: bool = false

func _ready() -> void:
	multiplayer.connected_to_server.connect(_on_connected)
	multiplayer.connection_failed.connect(_on_connection_failed)
	multiplayer.server_disconnected.connect(_on_disconnected)


func host_local(port: int = 9050) -> Error:
	var ws := WebSocketMultiplayerPeer.new()
	var err := ws.create_server(port)
	if err != OK:
		toast.emit("Kon lokale server niet starten (%s)" % err)
		return err
	_bind_peer(ws)
	my_id = 1
	connected = true
	connection_changed.emit(true)
	toast.emit("Lokale server actief op poort %s" % port)
	return OK


func join(address: String, port: int = 9050) -> Error:
	var ws := WebSocketMultiplayerPeer.new()
	var url := "ws://%s:%s" % [address, port]
	var err := ws.create_client(url)
	if err != OK:
		toast.emit("Verbinden mislukt (%s)" % err)
		return err
	_bind_peer(ws)
	toast.emit("Verbinden met %s…" % url)
	return OK


func disconnect_game() -> void:
	var room := _room()
	if room:
		room.set("active", false)
		room.set("players", {})
		room.set("phase", "lobby")
	if multiplayer.multiplayer_peer:
		multiplayer.multiplayer_peer.close()
	multiplayer.multiplayer_peer = null
	peer = null
	connected = false
	my_id = 0
	last_state = {}
	connection_changed.emit(false)


func _bind_peer(p: MultiplayerPeer) -> void:
	peer = p
	multiplayer.multiplayer_peer = p


func _on_connected() -> void:
	my_id = multiplayer.get_unique_id()
	connected = true
	connection_changed.emit(true)
	toast.emit("Verbonden")


func _on_connection_failed() -> void:
	connected = false
	connection_changed.emit(false)
	toast.emit("Verbinding mislukt")


func _on_disconnected() -> void:
	connected = false
	connection_changed.emit(false)
	toast.emit("Verbinding verbroken")


func _room() -> Node:
	return get_tree().get_first_node_in_group("room_server")


@rpc("any_peer", "reliable")
func c_hello(player_name: String, practice: bool) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_hello(multiplayer.get_remote_sender_id(), player_name, practice)


@rpc("any_peer", "reliable")
func c_start_game() -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_start(multiplayer.get_remote_sender_id())


@rpc("any_peer", "unreliable")
func c_input(dir_x: float, dir_z: float) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_input(multiplayer.get_remote_sender_id(), dir_x, dir_z)


@rpc("any_peer", "reliable")
func c_emote(text: String) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_emote(multiplayer.get_remote_sender_id(), text)


@rpc("any_peer", "reliable")
func c_vote(target_id: int) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_vote(multiplayer.get_remote_sender_id(), target_id)


@rpc("any_peer", "reliable")
func c_verdict(guilty: bool) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_verdict(multiplayer.get_remote_sender_id(), guilty)


@rpc("any_peer", "reliable")
func c_night_pick(house_id: int) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_night_pick(multiplayer.get_remote_sender_id(), house_id)


@rpc("any_peer", "reliable")
func c_enter_house(house_id: int) -> void:
	if not multiplayer.is_server():
		return
	var room := _room()
	if room:
		room.on_enter_house(multiplayer.get_remote_sender_id(), house_id)


@rpc("authority", "reliable")
func s_state(state: Dictionary) -> void:
	last_state = state
	state_updated.emit(state)


@rpc("authority", "reliable")
func s_toast(message: String) -> void:
	toast.emit(message)


func send_hello(player_name: String, practice: bool) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_hello(1, player_name, practice)
	else:
		c_hello.rpc_id(1, player_name, practice)


func send_start() -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_start(1)
	else:
		c_start_game.rpc_id(1)


func send_input(dir: Vector2) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_input(1, dir.x, dir.y)
	else:
		c_input.rpc_id(1, dir.x, dir.y)


func send_emote(text: String) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_emote(1, text)
	else:
		c_emote.rpc_id(1, text)


func send_vote(target_id: int) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_vote(1, target_id)
	else:
		c_vote.rpc_id(1, target_id)


func send_verdict(guilty: bool) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_verdict(1, guilty)
	else:
		c_verdict.rpc_id(1, guilty)


func send_night_pick(house_id: int) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_night_pick(1, house_id)
	else:
		c_night_pick.rpc_id(1, house_id)


func send_enter_house(house_id: int) -> void:
	if multiplayer.is_server():
		var room := _room()
		if room:
			room.on_enter_house(1, house_id)
	else:
		c_enter_house.rpc_id(1, house_id)
