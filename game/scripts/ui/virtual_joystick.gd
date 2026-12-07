extends Control
class_name VirtualJoystick

signal direction_changed(dir: Vector2)

@export var radius: float = 64.0
var _touch_index: int = -1
var _origin: Vector2 = Vector2.ZERO
var _knob_pos: Vector2 = Vector2.ZERO
var _dir: Vector2 = Vector2.ZERO

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP


func _draw() -> void:
	var center := size * 0.5
	draw_circle(center, radius, Color(0.12, 0.16, 0.22, 0.35))
	draw_arc(center, radius, 0, TAU, 48, Color(0.92, 0.88, 0.8, 0.45), 2.0, true)
	draw_circle(center + _knob_pos, radius * 0.38, Color(0.95, 0.9, 0.82, 0.75))


func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if st.pressed and _touch_index == -1:
			_touch_index = st.index
			_origin = st.position
			_update_knob(st.position)
		elif not st.pressed and st.index == _touch_index:
			_touch_index = -1
			_knob_pos = Vector2.ZERO
			_dir = Vector2.ZERO
			direction_changed.emit(_dir)
			queue_redraw()
	elif event is InputEventScreenDrag:
		var sd := event as InputEventScreenDrag
		if sd.index == _touch_index:
			_update_knob(sd.position)
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_touch_index = 0
				_origin = mb.position
				_update_knob(mb.position)
			else:
				_touch_index = -1
				_knob_pos = Vector2.ZERO
				_dir = Vector2.ZERO
				direction_changed.emit(_dir)
				queue_redraw()
	elif event is InputEventMouseMotion and _touch_index != -1:
		_update_knob((event as InputEventMouseMotion).position)


func _update_knob(pos: Vector2) -> void:
	var center := size * 0.5
	var delta := pos - center
	if delta.length() > radius:
		delta = delta.normalized() * radius
	_knob_pos = delta
	_dir = delta / radius
	direction_changed.emit(_dir)
	queue_redraw()


func get_direction() -> Vector2:
	return _dir
