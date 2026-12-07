extends Node

@onready var room_server: Node = $RoomServer
@onready var world: Node3D = $VillageWorld

func _ready() -> void:
	# RoomServer is always present; it only simulates when multiplayer.is_server().
	DisplayServer.window_set_title("Nachtdorp")
	# Keyboard movement aliases for editor testing
	_ensure_input_actions()


func _ensure_input_actions() -> void:
	_add_key("ui_left", KEY_A)
	_add_key("ui_right", KEY_D)
	_add_key("ui_up", KEY_W)
	_add_key("ui_down", KEY_S)


func _add_key(action: String, keycode: Key) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var ev := InputEventKey.new()
	ev.keycode = keycode
	# Avoid duplicate bindings spam
	for existing in InputMap.action_get_events(action):
		if existing is InputEventKey and existing.keycode == keycode:
			return
	InputMap.action_add_event(action, ev)
