# Nachtdorp

iOS-first 3D weerwolven-dorp in **Godot 4.3**, geïnspireerd op de dag/kampvuur/nacht-loop van [Who Howls?](https://store.steampowered.com/app/5422500/Who_Howls/) — geen Among Us-taken, geen voice in deze MVP.

## Wat speelt er

- **Practice** met bots, of host/join via WebSocket (`host:poort`)
- Rollen: dorpeling / weerwolf
- **Dag** — loop door het winterdorp, stuur snelle tekstregels
- **Kampvuur** — open stemmen, korte verdediging, schuldig/onschuldig
- **Nacht** — dorpelingen in huizen; weerwolven kiezen een huis
- **Ochtend** — slachtoffer + laatste woorden; wincheck

## Vereisten

- [Godot 4.3+](https://godotengine.org/download) (Standard)
- Voor iPhone: **Mac + Xcode** + Apple Developer account
- iOS export templates in Godot (`Editor → Manage Export Templates`)

## Lokaal spelen (editor)

```bash
cd game
godot4 --path . 
# of: open de map `game/` in Godot en druk F5
```

1. Kies **Practice (met bots)**
2. Druk **Start practice**
3. WASD / virtuele joystick om te lopen; knoppen voor stemmen / huis / nacht

Host/join op hetzelfde netwerk: één toestel **Host kamer**, anderen **Join** met `IP:9050`.

## Dedicated server (optioneel)

De host in de app start al een WebSocket-server op poort **9050**. Voor een vaste server-machine kun je dezelfde scene headless draaien en clients laten joinen op dat adres.

```bash
godot4 --path game --headless -- --server
```

(`--server` flag is voorbereid; practice/host in de UI dekt de MVP.)

## iOS export (op jouw Mac)

1. Open `game/project.godot` in Godot 4.3 op macOS  
2. **Project → Export → iOS** (preset `iOS` staat in `export_presets.cfg`)  
3. Vul Team ID / provisioning in  
4. Export als Xcode-project of archive  
5. In Xcode: selecteer je iPhone → **Run**

Bundle id (aanpasbaar): `com.nachtdorp.game`  
Oriëntatie: landscape  

> Deze Linux cloud-omgeving kan **geen IPA** bouwen. De game zelf ontwikkel/test je in de Godot-editor; device-install gebeurt op je Mac.

## Projectstructuur

```
game/
  project.godot
  export_presets.cfg      # iOS first
  scenes/main.tscn
  scripts/
    autoload/             # Net, Session
    server/room_server.gd # authoritative fasen
    world/village_world.gd
    ui/                   # home, lobby, HUD, joystick
```

## Niet in MVP

Proximity voice, 15 rollen, sporen, spoken, meerdere maps, App Store-release pipeline.

## Licentie

Code in deze repo: jouw project. Who Howls? is van CraftFullGames — dit is een eigen implementatie in dezelfde genre-richting, geen assets/code daarvan.
