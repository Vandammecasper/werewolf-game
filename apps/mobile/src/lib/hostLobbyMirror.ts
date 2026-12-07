import { Seat } from "@nachtdorp/shared";
import { get, onChildChanged, onChildAdded, ref, update } from "firebase/database";
import { getFirebase, isFirebaseConfigured } from "./firebase";

/**
 * Host mirrors player ready intents onto public.seats.
 * No-op in local mock (ready is written directly there).
 */
export function startHostReadyMirror(code: string): () => void {
  if (!isFirebaseConfigured()) return () => undefined;

  const { db } = getFirebase();
  const intentsRef = ref(db, `rooms/${code}/intents`);

  const handle = async (uid: string, val: { type?: string; ready?: boolean } | null) => {
    if (!val || val.type !== "ready" || typeof val.ready !== "boolean") return;
    const seatsSnap = await get(ref(db, `rooms/${code}/public/seats`));
    const seats = (seatsSnap.val() ?? []) as Seat[];
    const next = seats.map((s) => (s.uid === uid ? { ...s, ready: val.ready! } : s));
    await update(ref(db, `rooms/${code}/public`), { seats: next });
  };

  const offAdded = onChildAdded(intentsRef, (snap) => {
    void handle(snap.key!, snap.val());
  });
  const offChanged = onChildChanged(intentsRef, (snap) => {
    void handle(snap.key!, snap.val());
  });

  return () => {
    offAdded();
    offChanged();
  };
}
