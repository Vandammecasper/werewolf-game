extends Node3D

## Builds a compact snowbound village and syncs avatars from Net state.

var house_nodes: Dictionary = {}
var player_nodes: Dictionary = {}
var campfire: MeshInstance3D
var _state: Dictionary = {}

@onready var players_root: Node3D = $Players
@onready var houses_root: Node3D = $Houses
@onready var camera: Camera3D = $CameraPivot/Camera3D
@onready var camera_pivot: Node3D = $CameraPivot

func _ready() -> void:
	_build_ground()
	_build_campfire()
	_build_ambient()
	Net.state_updated.connect(_on_state)


func _process(_delta: float) -> void:
	_follow_local_player()


func _build_ground() -> void:
	var ground := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = Vector2(56, 56)
	ground.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("d9e2ec")
	mat.roughness = 0.92
	ground.material_override = mat
	add_child(ground)

	# Soft path ring
	var path := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 3.2
	torus.outer_radius = 4.4
	path.mesh = torus
	path.position = Vector3(0, 0.02, 0)
	path.rotation_degrees = Vector3(-90, 0, 0)
	var pmat := StandardMaterial3D.new()
	pmat.albedo_color = Color("b7c4ce")
	path.material_override = pmat
	add_child(path)


func _build_campfire() -> void:
	campfire = MeshInstance3D.new()
	var rock := CylinderMesh.new()
	rock.top_radius = 1.1
	rock.bottom_radius = 1.3
	rock.height = 0.35
	campfire.mesh = rock
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("5c4033")
	campfire.material_override = mat
	campfire.position = Vector3(0, 0.15, 0)
	add_child(campfire)

	var flame := MeshInstance3D.new()
	var fmesh := SphereMesh.new()
	fmesh.radius = 0.45
	fmesh.height = 0.9
	flame.mesh = fmesh
	var fmat := StandardMaterial3D.new()
	fmat.albedo_color = Color("ff7a18")
	fmat.emission_enabled = true
	fmat.emission = Color("ff9f1c")
	fmat.emission_energy_multiplier = 2.4
	flame.material_override = fmat
	flame.position = Vector3(0, 0.7, 0)
	add_child(flame)

	var light := OmniLight3D.new()
	light.light_color = Color("ffb347")
	light.light_energy = 1.6
	light.omni_range = 14.0
	light.position = Vector3(0, 2.2, 0)
	add_child(light)


func _build_ambient() -> void:
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, 35, 0)
	sun.light_energy = 0.85
	sun.light_color = Color("fff1dd")
	sun.shadow_enabled = true
	add_child(sun)

	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color("8fa6b8")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color("c5d4e0")
	e.ambient_light_energy = 0.55
	e.fog_enabled = true
	e.fog_light_color = Color("c9d6e0")
	e.fog_density = 0.008
	env.environment = e
	add_child(env)


func ensure_houses(houses: Array) -> void:
	for h in houses:
		var id: int = int(h["id"])
		if house_nodes.has(id):
			continue
		var node := _make_house(str(h["name"]), Color("6d7c6e") if id % 2 == 0 else Color("7a6a5a"))
		node.position = Vector3(float(h["x"]), 0, float(h["z"]))
		houses_root.add_child(node)
		house_nodes[id] = node


func _make_house(label: String, wall_color: Color) -> Node3D:
	var root := Node3D.new()
	root.name = label
	var body := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = Vector3(3.2, 2.4, 3.2)
	body.mesh = box
	body.position = Vector3(0, 1.2, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = wall_color
	body.material_override = mat
	root.add_child(body)

	var roof := MeshInstance3D.new()
	var prism := PrismMesh.new()
	prism.size = Vector3(3.6, 1.4, 3.6)
	roof.mesh = prism
	roof.position = Vector3(0, 3.0, 0)
	var rmat := StandardMaterial3D.new()
	rmat.albedo_color = Color("3f2f2a")
	roof.material_override = rmat
	root.add_child(roof)

	var door := MeshInstance3D.new()
	var dmesh := BoxMesh.new()
	dmesh.size = Vector3(0.9, 1.5, 0.12)
	door.mesh = dmesh
	door.position = Vector3(0, 0.75, 1.66)
	var dmat := StandardMaterial3D.new()
	dmat.albedo_color = Color("2b211c")
	door.material_override = dmat
	root.add_child(door)
	return root


func _on_state(state: Dictionary) -> void:
	_state = state
	if state.has("houses"):
		ensure_houses(state["houses"])
	_sync_players(state.get("players", []))


func _sync_players(list: Array) -> void:
	var seen := {}
	for p in list:
		var id: int = int(p["id"])
		seen[id] = true
		var node: Node3D
		if player_nodes.has(id):
			node = player_nodes[id]
		else:
			node = _make_avatar(p)
			players_root.add_child(node)
			player_nodes[id] = node
		node.visible = bool(p.get("alive", true)) or str(_state.get("phase", "")) == "morning"
		if bool(p.get("alive", true)):
			node.position = Vector3(float(p["x"]), 0, float(p["z"]))
		var label: Label3D = node.get_node("Name")
		var emote := str(p.get("emote", ""))
		if emote != "":
			label.text = "%s\n%s" % [p["name"], emote]
		else:
			label.text = str(p["name"])
		# Dim ghosts
		var body: MeshInstance3D = node.get_node("Body")
		var mat: StandardMaterial3D = body.material_override
		if not bool(p.get("alive", true)):
			mat.albedo_color = Color(0.7, 0.75, 0.85, 0.45)
			mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		else:
			mat.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED
			mat.albedo_color = Color(str(p["color"]))
	for id in player_nodes.keys():
		if not seen.has(id):
			player_nodes[id].queue_free()
			player_nodes.erase(id)


func _make_avatar(p: Dictionary) -> Node3D:
	var root := Node3D.new()
	root.name = "P%s" % p["id"]
	var body := MeshInstance3D.new()
	body.name = "Body"
	var capsule := CapsuleMesh.new()
	capsule.radius = 0.35
	capsule.height = 1.4
	body.mesh = capsule
	body.position = Vector3(0, 0.9, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(str(p["color"]))
	body.material_override = mat
	root.add_child(body)

	var head := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.28
	head.mesh = sphere
	head.position = Vector3(0, 1.75, 0)
	var hmat := StandardMaterial3D.new()
	hmat.albedo_color = Color("f1e6d6")
	head.material_override = hmat
	root.add_child(head)

	var label := Label3D.new()
	label.name = "Name"
	label.text = str(p["name"])
	label.font_size = 42
	label.position = Vector3(0, 2.35, 0)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.outline_size = 8
	label.modulate = Color("1a2332")
	root.add_child(label)
	return root


func _follow_local_player() -> void:
	var my_id: int = int(_state.get("my_id", Net.my_id))
	if not player_nodes.has(my_id):
		return
	var target: Vector3 = player_nodes[my_id].global_position
	camera_pivot.global_position = camera_pivot.global_position.lerp(target + Vector3(0, 0, 0), 0.12)
