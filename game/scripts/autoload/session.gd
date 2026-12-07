extends Node

## Shared session / lobby choices before (and while) connected.

signal changed

var player_name: String = "Speler"
var room_code: String = ""
var is_host: bool = false
var practice_mode: bool = false
var server_address: String = "127.0.0.1"
var server_port: int = 9050

const COLORS := [
	Color("e63946"),
	Color("457b9d"),
	Color("2a9d8f"),
	Color("e9c46a"),
	Color("f4a261"),
	Color("9b5de5"),
	Color("00bbf9"),
	Color("fee440"),
]

func notify() -> void:
	changed.emit()
