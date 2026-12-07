import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assignRoles,
  checkWinner,
  createInitialPublicState,
  createPrivateStates,
  resolveDayVote,
  applyDisconnectSkip,
} from "./engine";
import type { Seat } from "@nachtdorp/shared";

function seatsFor(uids: string[]): Seat[] {
  return uids.map((uid, seatId) => ({
    seatId,
    uid,
    nickname: uid,
    alive: true,
    ready: true,
  }));
}

describe("assignRoles", () => {
  it("assigns expected wolf counts", () => {
    const roles = assignRoles(["a", "b", "c", "d", "e", "f"], () => 0);
    const wolves = Object.values(roles).filter((r) => r === "werewolf").length;
    assert.equal(wolves, 2);
  });
});

describe("resolveDayVote", () => {
  it("eliminates majority target and continues when wolves remain", () => {
    const uids = ["h", "a", "b", "c", "d", "e"];
    const roles = {
      h: "villager" as const,
      a: "werewolf" as const,
      b: "werewolf" as const,
      c: "villager" as const,
      d: "villager" as const,
      e: "villager" as const,
    };
    const snapshot = {
      roles,
      public: createInitialPublicState("h", seatsFor(uids)),
      privateByUid: createPrivateStates(roles),
    };
    snapshot.public.phase = "day_vote";

    const votes = applyDisconnectSkip(uids, {
      h: "c",
      a: "c",
      b: "c",
      d: "c",
    });
    const next = resolveDayVote(snapshot, votes, Date.now());
    assert.equal(next.public.seats.find((s) => s.uid === "c")?.alive, false);
    assert.equal(next.public.phase, "night");
    assert.equal(votes.e, "skip");
  });
});

describe("checkWinner", () => {
  it("detects villager win when no wolves alive", () => {
    const roles = { a: "villager" as const, b: "werewolf" as const };
    const publicState = createInitialPublicState("a", seatsFor(["a", "b"]));
    publicState.seats = publicState.seats.map((s) =>
      s.uid === "b" ? { ...s, alive: false } : s
    );
    assert.equal(checkWinner(roles, publicState), "villagers");
  });
});