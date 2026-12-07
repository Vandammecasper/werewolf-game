import {
  DEFAULT_DEVICE_STATS,
  DeviceCue,
  DeviceStats,
  NightChoice,
  Phase,
  PrivatePlayerState,
  PublicRoomState,
  Role,
  Seat,
  SectorLeak,
  TIMER_PRESETS,
  WinSide,
  sectorDegreesForDirectionLevel,
  werewolfCountForPlayers,
} from "@nachtdorp/shared";

export type HostSnapshot = {
  public: PublicRoomState;
  privateByUid: Record<string, PrivatePlayerState>;
  /** Full role map — host engine only, never mirrored to UI. */
  roles: Record<string, Role>;
};

export type PhaseAdvanceResult = HostSnapshot & {
  leaks: SectorLeak[];
};

function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function assignRoles(uids: string[], rng: () => number = Math.random): Record<string, Role> {
  const wolfCount = werewolfCountForPlayers(uids.length);
  const order = shuffle(uids, rng);
  const roles: Record<string, Role> = {};
  order.forEach((uid, index) => {
    roles[uid] = index < wolfCount ? "werewolf" : "villager";
  });
  return roles;
}

export function createInitialPublicState(hostUid: string, seats: Seat[]): PublicRoomState {
  return {
    phase: "lobby",
    endsAt: null,
    seats,
    hostUid,
    wolfUids: {},
    log: [],
    winner: null,
    lastEliminatedUid: null,
  };
}

export function createPrivateStates(roles: Record<string, Role>): Record<string, PrivatePlayerState> {
  const out: Record<string, PrivatePlayerState> = {};
  for (const [uid, role] of Object.entries(roles)) {
    out[uid] = {
      role,
      device: { ...DEFAULT_DEVICE_STATS },
      lastCue: null,
      nightChoice: null,
    };
  }
  return out;
}

function aliveSeats(state: PublicRoomState): Seat[] {
  return state.seats.filter((s) => s.alive);
}

export function checkWinner(roles: Record<string, Role>, publicState: PublicRoomState): WinSide {
  const alive = aliveSeats(publicState);
  const wolves = alive.filter((s) => roles[s.uid] === "werewolf").length;
  const villagers = alive.length - wolves;
  if (wolves === 0) return "villagers";
  if (wolves >= villagers) return "werewolves";
  return null;
}

function withEndsAt(phase: Phase, now: number): number | null {
  if (phase === "lobby" || phase === "ended") return null;
  const key = phase as keyof typeof TIMER_PRESETS;
  return now + TIMER_PRESETS[key];
}

export function advancePhase(
  snapshot: HostSnapshot,
  next: Phase,
  now = Date.now(),
  extraLog?: string
): HostSnapshot {
  const log = extraLog ? [...snapshot.public.log, extraLog] : [...snapshot.public.log];
  let winner = snapshot.public.winner;
  if (next === "ended") {
    winner = checkWinner(snapshot.roles, snapshot.public) ?? snapshot.public.winner;
  }
  return {
    ...snapshot,
    public: {
      ...snapshot.public,
      phase: next,
      endsAt: withEndsAt(next, now),
      log,
      winner,
      wolfUids:
        next === "lobby"
          ? {}
          : Object.fromEntries(
              Object.entries(snapshot.roles)
                .filter(([, role]) => role === "werewolf")
                .map(([uid]) => [uid, true as const])
            ),
    },
  };
}

export function resolveDayVote(
  snapshot: HostSnapshot,
  votes: Record<string, string | "skip">,
  now = Date.now()
): HostSnapshot {
  const tallies = new Map<string, number>();
  for (const target of Object.values(votes)) {
    if (target === "skip") continue;
    tallies.set(target, (tallies.get(target) ?? 0) + 1);
  }

  let eliminated: string | null = null;
  let best = 0;
  let tie = false;
  for (const [uid, count] of tallies) {
    if (count > best) {
      best = count;
      eliminated = uid;
      tie = false;
    } else if (count === best) {
      tie = true;
    }
  }
  if (tie || best === 0) eliminated = null;

  const seats = snapshot.public.seats.map((s) =>
    s.uid === eliminated ? { ...s, alive: false } : s
  );
  const nextPublic: PublicRoomState = {
    ...snapshot.public,
    seats,
    lastEliminatedUid: eliminated,
    log: [
      ...snapshot.public.log,
      eliminated
        ? `${seats.find((s) => s.uid === eliminated)?.nickname ?? "Speler"} is verbannen.`
        : "Geen verbanning (gelijkspel of skip).",
    ],
  };

  const winner = checkWinner(snapshot.roles, nextPublic);
  if (winner) {
    return advancePhase(
      { ...snapshot, public: { ...nextPublic, winner } },
      "ended",
      now,
      winner === "villagers" ? "Dorpelingen winnen." : "Weerwolven winnen."
    );
  }
  return advancePhase({ ...snapshot, public: nextPublic }, "night", now);
}

export function resolveWolfKill(
  snapshot: HostSnapshot,
  votes: Record<string, string | "skip">,
  now = Date.now()
): HostSnapshot {
  const tallies = new Map<string, number>();
  for (const target of Object.values(votes)) {
    if (target === "skip") continue;
    tallies.set(target, (tallies.get(target) ?? 0) + 1);
  }
  let victim: string | null = null;
  let best = 0;
  for (const [uid, count] of tallies) {
    if (count > best) {
      best = count;
      victim = uid;
    }
  }

  const seats = snapshot.public.seats.map((s) =>
    s.uid === victim ? { ...s, alive: false } : s
  );
  const nextPublic: PublicRoomState = {
    ...snapshot.public,
    seats,
    lastEliminatedUid: victim,
    log: [
      ...snapshot.public.log,
      victim
        ? `${seats.find((s) => s.uid === victim)?.nickname ?? "Speler"} is 's nachts verdwenen.`
        : "De nacht bleef stil — niemand stierf.",
    ],
  };

  const winner = checkWinner(snapshot.roles, nextPublic);
  if (winner) {
    return advancePhase(
      { ...snapshot, public: { ...nextPublic, winner } },
      "ended",
      now,
      winner === "villagers" ? "Dorpelingen winnen." : "Weerwolven winnen."
    );
  }
  return advancePhase({ ...snapshot, public: nextPublic }, "night_resolve", now);
}

/** Mark missing voters as skip. */
export function applyDisconnectSkip(
  expectedUids: string[],
  votes: Record<string, string | "skip">
): Record<string, string | "skip"> {
  const next = { ...votes };
  for (const uid of expectedUids) {
    if (next[uid] == null) next[uid] = "skip";
  }
  return next;
}

export function buildDeviceCue(
  listenerUid: string,
  snapshot: HostSnapshot,
  rng: () => number = Math.random
): DeviceCue | null {
  const priv = snapshot.privateByUid[listenerUid];
  if (!priv || priv.nightChoice !== "listen") return null;
  if (priv.role === "werewolf") return null;

  const seats = snapshot.public.seats.filter((s) => s.alive);
  const wolves = seats.filter((s) => snapshot.roles[s.uid] === "werewolf");
  if (wolves.length === 0) return null;

  const reliability = priv.device.reliability / 5;
  const hit = rng() < 0.35 + reliability * 0.55;
  const target = hit ? wolves[Math.floor(rng() * wolves.length)] : seats[Math.floor(rng() * seats.length)];
  const seatIndex = seats.findIndex((s) => s.uid === target.uid);
  const bearingDeg = (seatIndex / Math.max(seats.length, 1)) * 360;
  const sectorDeg = sectorDegreesForDirectionLevel(priv.device.direction);
  const leakRisk = Math.max(0.05, 0.55 - priv.device.silence * 0.08);

  return {
    bearingDeg,
    sectorDeg,
    confidence: hit ? 0.4 + reliability * 0.5 : 0.2,
    leakRisk,
    at: Date.now(),
  };
}

export function buildSectorLeak(cue: DeviceCue, listenerSeatIndex: number, seatCount: number): SectorLeak | null {
  if (Math.random() > cue.leakRisk) return null;
  const bearingDeg = (listenerSeatIndex / Math.max(seatCount, 1)) * 360;
  return {
    bearingDeg,
    sectorDeg: Math.min(180, cue.sectorDeg + 40),
    intensity: cue.leakRisk,
    at: Date.now(),
  };
}

export function applyUpgradeSpend(
  device: DeviceStats,
  stat: keyof Omit<DeviceStats, "upgradePoints">
): DeviceStats {
  if (device.upgradePoints <= 0) return device;
  if (device[stat] >= 5) return device;
  return {
    ...device,
    [stat]: device[stat] + 1,
    upgradePoints: device.upgradePoints - 1,
  };
}

export function grantMinigamePoints(device: DeviceStats, successStreak: number): DeviceStats {
  const gained = 1 + Math.floor(successStreak / 2);
  return { ...device, upgradePoints: device.upgradePoints + gained };
}

export function setNightChoice(
  snapshot: HostSnapshot,
  uid: string,
  choice: NightChoice
): HostSnapshot {
  const priv = snapshot.privateByUid[uid];
  if (!priv) return snapshot;
  return {
    ...snapshot,
    privateByUid: {
      ...snapshot.privateByUid,
      [uid]: { ...priv, nightChoice: choice },
    },
  };
}
