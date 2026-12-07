# Nachtdorp

Weerwolf social-deduction app (React Native / Expo) — virtuele cirkel, dag/nacht, WW-chat, visueel luisterdevice.

> Het oude Godot 3D-prototype staat nog in `game/` (legacy). De actieve richting is de Expo-monorepo hieronder.

## Architectuur (locked)

- **Expo** iOS + Android (Expo Go → TestFlight / Play internal)
- **Firebase Anonymous Auth** + **Realtime Database**
- **Geen Cloud Functions** — host-device is referee (spoiler-vrije UI: host ziet alleen eigen rol)
- Device cues: **visueel** (sector glow)
- Disconnect: **skip stem**
- Timers: **vaste presets**

## Monorepo

```
apps/mobile              Expo Router app
packages/shared          Types, timer presets, helpers
packages/game-engine     Pure host state machine (testbaar)
firebase/                RTDB security rules (geen functions/)
game/                    Legacy Godot prototype
```

## Snel starten (local mock, geen Firebase)

```bash
npm install
npm run mobile
```

Zonder `apps/mobile/.env` draait de app in **local mock mode**:

1. Kies nickname → **Kamer maken**
2. **+ 3 bots** → jezelf **Ready** → **Start spel**
3. Rol reveal (alleen jouw rol) → dagfase

## Firebase koppelen

1. Volg `firebase/README.md`
2. Kopieer `apps/mobile/.env.example` → `apps/mobile/.env` en vul web-config in
3. `npm run mobile`

## Scripts

| Command | Doel |
|---|---|
| `npm run mobile` | Expo dev server |
| `npm run typecheck` | TS check alle workspaces |
| `npm run test` | Engine unit tests |

## Volgende bouwstenen

- Dagchat + dagstemming UI
- Nacht: WW-chat, kill-vote, listen vs minigame
- Sector-leak naar wolven
- Match history write
- EAS Build / TestFlight
