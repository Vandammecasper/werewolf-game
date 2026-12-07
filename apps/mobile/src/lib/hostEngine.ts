import {
  advancePhase,
  assignRoles,
  createPrivateStates,
  type HostSnapshot,
} from "@nachtdorp/game-engine";
import { PublicRoomState, Seat } from "@nachtdorp/shared";
import { writeHostPrivate, writeHostPublic, writeHostSecret } from "./session";
import { isFirebaseConfigured } from "./firebase";
import { localRoomStore } from "./localRoomStore";

/**
 * Host engine runs only on the host device.
 * Role map stays in memory + host-only RTDB path — never shown in UI.
 */
export async function hostStartGame(code: string, publicState: PublicRoomState) {
  const seats = publicState.seats;
  if (seats.length < 4) {
    throw new Error("Minimaal 4 spelers nodig (voeg bots toe in local mock).");
  }

  const uids = seats.map((s) => s.uid);
  const roles = assignRoles(uids);
  const privateByUid = createPrivateStates(roles);
  const snapshot: HostSnapshot = {
    roles,
    privateByUid,
    public: {
      ...publicState,
      seats: seats.map((s) => ({ ...s, ready: false })),
      log: ["Rollen zijn verdeeld. Alleen jij ziet jouw rol."],
      winner: null,
      lastEliminatedUid: null,
    },
  };

  const revealed = advancePhase(snapshot, "role_reveal", Date.now());

  await writeHostSecret(code, { roles: revealed.roles });
  await writeHostPrivate(code, revealed.privateByUid);
  await writeHostPublic(code, revealed.public);

  // Auto-advance role_reveal → day after preset timer (host scheduler)
  const endsAt = revealed.public.endsAt;
  if (endsAt) {
    const delay = Math.max(0, endsAt - Date.now());
    setTimeout(() => {
      void hostAdvanceToDay(code, revealed);
    }, delay);
  }

  return revealed;
}

async function hostAdvanceToDay(code: string, snapshot: HostSnapshot) {
  // Re-read local/public if needed; for scaffold use provided snapshot phase check
  const next = advancePhase(snapshot, "day", Date.now(), "De dag breekt aan.");
  await writeHostPublic(code, next.public);
  await writeHostSecret(code, { roles: next.roles });
}

export function addLocalBots(code: string, count = 3) {
  if (isFirebaseConfigured()) {
    throw new Error("Bots zijn alleen beschikbaar in local mock mode.");
  }
  localRoomStore.addBots(code, count);
}

export function mirrorReadyOnSeats(seats: Seat[], uid: string, ready: boolean): Seat[] {
  return seats.map((s) => (s.uid === uid ? { ...s, ready } : s));
}
