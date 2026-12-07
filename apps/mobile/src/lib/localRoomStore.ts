import {
  PrivatePlayerState,
  PublicRoomState,
  RoomMeta,
  Seat,
} from "@nachtdorp/shared";
import type { SessionUser } from "./session";

type Room = {
  meta: RoomMeta;
  public: PublicRoomState;
  privateByUid: Record<string, PrivatePlayerState>;
  hostSecret: unknown;
  chat: { day: unknown[]; wolves: unknown[] };
};

type Listener = (value: unknown) => void;

const rooms = new Map<string, Room>();
const publicListeners = new Map<string, Set<Listener>>();
const privateListeners = new Map<string, Set<Listener>>();
let localUid: string | null = null;
const nicknames = new Map<string, string>();

function emitPublic(code: string) {
  const room = rooms.get(code);
  const set = publicListeners.get(code);
  if (!room || !set) return;
  for (const cb of set) cb(structuredClone(room.public));
}

function emitPrivate(code: string, uid: string) {
  const room = rooms.get(code);
  const key = `${code}:${uid}`;
  const set = privateListeners.get(key);
  if (!room || !set) return;
  for (const cb of set) cb(structuredClone(room.privateByUid[uid] ?? null));
}

export const localRoomStore = {
  ensureLocalUid(): string {
    if (!localUid) {
      localUid = `local-${Math.random().toString(36).slice(2, 10)}`;
    }
    return localUid;
  },

  setNickname(uid: string, nickname: string) {
    nicknames.set(uid, nickname);
  },

  createRoom(code: string, session: SessionUser): string {
    const seat: Seat = {
      seatId: 0,
      uid: session.uid,
      nickname: session.nickname,
      alive: true,
      ready: false,
    };
    rooms.set(code, {
      meta: {
        code,
        createdAt: Date.now(),
        status: "open",
        hostUid: session.uid,
      },
      public: {
        phase: "lobby",
        endsAt: null,
        seats: [seat],
        hostUid: session.uid,
        wolfUids: {},
        log: [],
        winner: null,
        lastEliminatedUid: null,
      },
      privateByUid: {},
      hostSecret: null,
      chat: { day: [], wolves: [] },
    });
    emitPublic(code);
    return code;
  },

  joinRoom(code: string, session: SessionUser) {
    const room = rooms.get(code);
    if (!room) throw new Error("Kamer niet gevonden (local mock).");
    if (room.meta.status !== "open") throw new Error("Deze kamer speelt al.");
    if (room.public.seats.some((s) => s.uid === session.uid)) return;
    if (room.public.seats.length >= 12) throw new Error("Kamer is vol (max 12).");
    room.public.seats.push({
      seatId: room.public.seats.length,
      uid: session.uid,
      nickname: session.nickname,
      alive: true,
      ready: false,
    });
    emitPublic(code);
  },

  subscribePublic(code: string, cb: Listener): () => void {
    if (!publicListeners.has(code)) publicListeners.set(code, new Set());
    publicListeners.get(code)!.add(cb);
    const room = rooms.get(code);
    if (room) cb(structuredClone(room.public));
    return () => publicListeners.get(code)?.delete(cb);
  },

  subscribePrivate(code: string, uid: string, cb: Listener): () => void {
    const key = `${code}:${uid}`;
    if (!privateListeners.has(key)) privateListeners.set(key, new Set());
    privateListeners.get(key)!.add(cb);
    const room = rooms.get(code);
    if (room) cb(structuredClone(room.privateByUid[uid] ?? null));
    return () => privateListeners.get(key)?.delete(cb);
  },

  setReady(code: string, uid: string, ready: boolean) {
    const room = rooms.get(code);
    if (!room) return;
    room.public.seats = room.public.seats.map((s) =>
      s.uid === uid ? { ...s, ready } : s
    );
    emitPublic(code);
  },

  writePublic(code: string, publicState: unknown) {
    const room = rooms.get(code);
    if (!room) return;
    room.public = publicState as PublicRoomState;
    if (room.public.phase !== "lobby") room.meta.status = "playing";
    if (room.public.phase === "ended") room.meta.status = "finished";
    emitPublic(code);
  },

  writePrivate(code: string, privateByUid: Record<string, unknown>) {
    const room = rooms.get(code);
    if (!room) return;
    room.privateByUid = {
      ...room.privateByUid,
      ...(privateByUid as Record<string, PrivatePlayerState>),
    };
    for (const uid of Object.keys(privateByUid)) {
      emitPrivate(code, uid);
    }
  },

  writeHostSecret(code: string, payload: unknown) {
    const room = rooms.get(code);
    if (!room) return;
    room.hostSecret = payload;
  },

  pushChat(
    code: string,
    channel: "day" | "wolves",
    message: { uid: string; nickname: string; text: string }
  ) {
    const room = rooms.get(code);
    if (!room) return;
    room.chat[channel].push({ ...message, at: Date.now() });
  },

  /** Local-only helper: add bot seats so host can demo alone. */
  addBots(code: string, count: number) {
    const room = rooms.get(code);
    if (!room) return;
    for (let i = 0; i < count; i += 1) {
      const uid = `bot-${room.public.seats.length}`;
      room.public.seats.push({
        seatId: room.public.seats.length,
        uid,
        nickname: `Bot ${i + 1}`,
        alive: true,
        ready: true,
      });
    }
    emitPublic(code);
  },

  getRoom(code: string) {
    return rooms.get(code) ?? null;
  },
};
