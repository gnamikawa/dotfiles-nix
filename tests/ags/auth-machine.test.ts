import { describe, expect, test } from "vitest";

import {
  type Event,
  type State,
  acceptsPasswordInput,
  initialState,
  reduce,
  showsAuthenticationActivity,
} from "../../assets/home/.config/ags/common/auth-machine.ts";

function run(events: Event[], from: State = initialState): State {
  return events.reduce(reduce, from);
}

const locked = run([{ type: "acquire" }, { type: "acquired" }]);

describe("the session lock's handshake", () => {
  test("locks once the compositor confirms the lock was acquired", () => {
    expect(run([{ type: "acquire" }]).phase).toBe("acquiring");
    expect(locked.phase).toBe("locked");
  });

  test("fails when the compositor refuses the lock", () => {
    expect(
      run([{ type: "acquire" }, { type: "acquisitionFailed" }]).phase,
    ).toBe("failed");
  });

  test("unlocks when the compositor signals it, even mid-attempt", () => {
    for (const from of [
      run([{ type: "acquire" }]),
      locked,
      reduce(locked, { type: "submit" }),
    ]) {
      expect(reduce(from, { type: "unlockSignalled" }).phase).toBe("unlocking");
    }
  });

  test("finishes unlocking only after the compositor round trip completes", () => {
    const unlocking = reduce(locked, { type: "unlockSignalled" });
    expect(reduce(unlocking, { type: "unlockRoundtripCompleted" }).phase).toBe(
      "unlocked",
    );
  });
});

describe("password input", () => {
  test("is accepted only while locked, so typing never clobbers an attempt in flight", () => {
    expect(acceptsPasswordInput(locked)).toBe(true);
    for (const phase of [
      "idle",
      "acquiring",
      "authenticating",
      "unlocking",
      "unlocked",
      "failed",
    ] as const) {
      expect(acceptsPasswordInput({ phase, attempt: 0 })).toBe(false);
    }
  });

  test("shows checking activity only while authenticating", () => {
    expect(showsAuthenticationActivity("authenticating")).toBe(true);
    expect(showsAuthenticationActivity("locked")).toBe(false);
  });
});

describe("authentication attempts", () => {
  test("number each submit, so replies can be matched to their attempt", () => {
    const first = reduce(locked, { type: "submit" });
    expect(first).toEqual({ phase: "authenticating", attempt: 1 });
  });

  test("return to locked when the current attempt fails", () => {
    const authenticating = reduce(locked, { type: "submit" });
    expect(
      reduce(authenticating, { type: "authenticationFailed", attempt: 1 })
        .phase,
    ).toBe("locked");
  });

  test("ignore a late reply from a superseded attempt, so a stale failure cannot undo a retry", () => {
    const secondAttempt = run(
      [
        { type: "submit" },
        { type: "authenticationFailed", attempt: 1 },
        { type: "submit" },
      ],
      locked,
    );
    expect(
      reduce(secondAttempt, { type: "authenticationFailed", attempt: 1 }),
    ).toBe(secondAttempt);
  });

  test("start unlocking when the current attempt succeeds", () => {
    const authenticating = reduce(locked, { type: "submit" });
    expect(
      reduce(authenticating, { type: "authenticationSucceeded", attempt: 1 })
        .phase,
    ).toBe("unlocking");
  });
});

test("an event that does not apply returns the same state, so callers can tell nothing changed", () => {
  expect(reduce(initialState, { type: "submit" })).toBe(initialState);
});
