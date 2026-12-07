import { generateRoomCode, RoomMeta, Seat } from "@nachtdorp/shared";
import {
  onAuthStateChanged,
  signInAnonymously,
  User,
} from "firebase/auth";
import {
  get,
  onDisconnect,
  onValue,
  push,
  ref,
  set,
  update,
} from "firebase/database";
import { getFirebase, isFirebaseConfigured } from "./firebase";
import { localRoomStore } from "./localRoomStore";

export type SessionUser = {
  uid: string;
  nickname: string;
};

const NICK_KEY = "nachtdorp.nickname";

export async function ensureSession(nickname: string): Promise<SessionUser> {
  const clean = nickname.trim().slice(0, 16) || "Speler";

  if (!isFirebaseConfigured()) {
    const uid = localRoomStore.ensureLocalUid();
    localRoomStore.setNickname(uid, clean);
    return { uid, nickname: clean };
  }

  const { auth, db } = getFirebase();
  if (!auth.currentUser) {
    await signInAnonymously(auth);
  }
  const user = auth.currentUser!;
  await set(ref(db, `users/${user.uid}`), {
    nickname: clean,
    lastSeen: Date.now(),
  });
  return { uid: user.uid, nickname: clean };
}

export function watchAuth(cb: (user: User | null) => void): () => void {
  if (!isFirebaseConfigured()) {
    cb(null);
    return () => undefined;
  }
  const { auth } = getFirebase();
  return onAuthStateChanged(auth, cb);
}

export async function createRoom(session: SessionUser): Promise<string> {
  const code = generateRoomCode();

  if (!isFirebaseConfigured()) {
    return localRoomStore.createRoom(code, session);
  }

  const { db } = getFirebase();
  const meta: RoomMeta = {
    code,
    createdAt: Date.now(),
    status: "open",
    hostUid: session.uid,
  };
  await set(ref(db, `rooms/${code}/meta`), meta);
  await set(ref(db, `rooms/${code}/members/${session.uid}`), {
    nickname: session.nickname,
    joinedAt: Date.now(),
  });
  const seat: Seat = {
    seatId: 0,
    uid: session.uid,
    nickname: session.nickname,
    alive: true,
    ready: false,
  };
  await set(ref(db, `rooms/${code}/public`), {
    phase: "lobby",
    endsAt: null,
    seats: [seat],
    hostUid: session.uid,
    wolfUids: {},
    log: [],
    winner: null,
    lastEliminatedUid: null,
  });
  const presence = ref(db, `rooms/${code}/members/${session.uid}/presence`);
  await set(presence, true);
  onDisconnect(presence).remove();
  return code;
}

export async function joinRoom(code: string, session: SessionUser): Promise<void> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) throw new Error("Voer een roomcode in.");

  if (!isFirebaseConfigured()) {
    localRoomStore.joinRoom(normalized, session);
    return;
  }

  const { db } = getFirebase();
  const metaSnap = await get(ref(db, `rooms/${normalized}/meta`));
  if (!metaSnap.exists()) throw new Error("Kamer niet gevonden.");
  const meta = metaSnap.val() as RoomMeta;
  if (meta.status !== "open") throw new Error("Deze kamer speelt al.");

  const publicSnap = await get(ref(db, `rooms/${normalized}/public`));
  const seats = (publicSnap.val()?.seats ?? []) as Seat[];
  if (seats.some((s) => s.uid === session.uid)) return;
  if (seats.length >= 12) throw new Error("Kamer is vol (max 12).");

  const seat: Seat = {
    seatId: seats.length,
    uid: session.uid,
    nickname: session.nickname,
    alive: true,
    ready: false,
  };

  await set(ref(db, `rooms/${normalized}/members/${session.uid}`), {
    nickname: session.nickname,
    joinedAt: Date.now(),
  });
  await update(ref(db, `rooms/${normalized}/public`), {
    seats: [...seats, seat],
  });
  const presence = ref(db, `rooms/${normalized}/members/${session.uid}/presence`);
  await set(presence, true);
  onDisconnect(presence).remove();
}

export function subscribePublic(
  code: string,
  onData: (value: unknown) => void
): () => void {
  if (!isFirebaseConfigured()) {
    return localRoomStore.subscribePublic(code, onData);
  }
  const { db } = getFirebase();
  const r = ref(db, `rooms/${code}/public`);
  return onValue(r, (snap) => onData(snap.val()));
}

export function subscribePrivate(
  code: string,
  uid: string,
  onData: (value: unknown) => void
): () => void {
  if (!isFirebaseConfigured()) {
    return localRoomStore.subscribePrivate(code, uid, onData);
  }
  const { db } = getFirebase();
  const r = ref(db, `rooms/${code}/private/${uid}`);
  return onValue(r, (snap) => onData(snap.val()));
}

export async function setReady(code: string, uid: string, ready: boolean, isHost: boolean) {
  if (!isFirebaseConfigured()) {
    localRoomStore.setReady(code, uid, ready);
    return;
  }
  const { db } = getFirebase();
  await set(ref(db, `rooms/${code}/intents/${uid}`), {
    type: "ready",
    ready,
    at: Date.now(),
  });
  // Host also mirrors ready onto seats for lobby UX
  if (isHost) {
    const snap = await get(ref(db, `rooms/${code}/public/seats`));
    const seats = (snap.val() ?? []) as Seat[];
    const next = seats.map((s) => (s.uid === uid ? { ...s, ready } : s));
    await update(ref(db, `rooms/${code}/public`), { seats: next });
  }
}

export async function writeHostPublic(code: string, publicState: unknown) {
  if (!isFirebaseConfigured()) {
    localRoomStore.writePublic(code, publicState);
    return;
  }
  const { db } = getFirebase();
  await set(ref(db, `rooms/${code}/public`), publicState);
}

export async function writeHostPrivate(
  code: string,
  privateByUid: Record<string, unknown>
) {
  if (!isFirebaseConfigured()) {
    localRoomStore.writePrivate(code, privateByUid);
    return;
  }
  const { db } = getFirebase();
  await update(ref(db, `rooms/${code}/private`), privateByUid);
}

export async function writeHostSecret(code: string, payload: unknown) {
  if (!isFirebaseConfigured()) {
    localRoomStore.writeHostSecret(code, payload);
    return;
  }
  const { db } = getFirebase();
  await set(ref(db, `rooms/${code}/host`), payload);
}

export async function pushChat(
  code: string,
  channel: "day" | "wolves",
  message: { uid: string; nickname: string; text: string }
) {
  if (!isFirebaseConfigured()) {
    localRoomStore.pushChat(code, channel, message);
    return;
  }
  const { db } = getFirebase();
  await push(ref(db, `rooms/${code}/chat/${channel}`), {
    ...message,
    at: Date.now(),
  });
}

export { NICK_KEY };
