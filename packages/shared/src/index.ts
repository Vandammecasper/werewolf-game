export type Role = "villager" | "werewolf";

export type Phase =
  | "lobby"
  | "role_reveal"
  | "day"
  | "day_vote"
  | "night"
  | "night_resolve"
  | "ended";

export type NightChoice = "listen" | "upgrade";

export type WinSide = "villagers" | "werewolves" | null;

/** Fixed timer presets (ms). */
export const TIMER_PRESETS = {
  role_reveal: 8_000,
  day: 120_000,
  day_vote: 45_000,
  night: 60_000,
  night_resolve: 8_000,
} as const satisfies Record<Exclude<Phase, "lobby" | "ended">, number>;

export type TimerPhase = keyof typeof TIMER_PRESETS;

export type Seat = {
  seatId: number;
  uid: string;
  nickname: string;
  alive: boolean;
  ready: boolean;
};

export type DeviceStats = {
  /** 1–5: direction specificity */
  direction: number;
  /** 1–5: true-hit reliability */
  reliability: number;
  /** 1–5: lower leak chance to wolves */
  silence: number;
  /** 1–5: longer detection window */
  window: number;
  upgradePoints: number;
};

export const DEFAULT_DEVICE_STATS: DeviceStats = {
  direction: 1,
  reliability: 1,
  silence: 1,
  window: 1,
  upgradePoints: 0,
};

export type PublicRoomState = {
  phase: Phase;
  endsAt: number | null;
  seats: Seat[];
  hostUid: string;
  /** Map for RTDB rules: wolfUids/{uid} = true */
  wolfUids: Record<string, boolean>;
  log: string[];
  winner: WinSide;
  /** Day/night vote tallies are resolved by host; clients only see result via log. */
  lastEliminatedUid: string | null;
};

export type PrivatePlayerState = {
  role: Role;
  device: DeviceStats;
  /** Latest visual cue for listeners (bearing in degrees on circle). */
  lastCue: DeviceCue | null;
  nightChoice: NightChoice | null;
};

export type DeviceCue = {
  /** Center bearing of highlighted sector (0 = seat 0). */
  bearingDeg: number;
  /** Sector width in degrees (larger = less specific). */
  sectorDeg: number;
  confidence: number;
  leakRisk: number;
  at: number;
};

export type SectorLeak = {
  /** Approximate sector of the listening villager, not always exact seat. */
  bearingDeg: number;
  sectorDeg: number;
  intensity: number;
  at: number;
};

export type PlayerIntent =
  | { type: "ready"; ready: boolean }
  | { type: "day_vote"; targetUid: string }
  | { type: "wolf_kill_vote"; targetUid: string }
  | { type: "night_choice"; choice: NightChoice }
  | { type: "chat"; channel: "day" | "wolves"; text: string }
  | { type: "upgrade_spend"; stat: keyof Omit<DeviceStats, "upgradePoints"> };

export type RoomMeta = {
  code: string;
  createdAt: number;
  status: "open" | "playing" | "finished";
  hostUid: string;
};

export type ChatMessage = {
  id: string;
  uid: string;
  nickname: string;
  text: string;
  at: number;
};

export type MatchHistory = {
  matchId: string;
  code: string;
  finishedAt: number;
  winner: WinSide;
  participants: Array<{ uid: string; nickname: string; role: Role }>;
  log: string[];
};

export function generateRoomCode(length = 5): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function werewolfCountForPlayers(n: number): number {
  if (n <= 5) return 1;
  if (n <= 8) return 2;
  if (n <= 11) return 3;
  return 4;
}

export function sectorDegreesForDirectionLevel(level: number): number {
  const map = [180, 120, 90, 60, 40];
  return map[Math.min(5, Math.max(1, level)) - 1];
}
