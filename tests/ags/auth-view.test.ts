import { describe, expect, test, vi } from "vitest";

async function load() {
  vi.resetModules();
  const view =
    await import("../../assets/home/.config/ags/common/auth-view.ts");
  const power = await import("../../assets/home/.config/ags/common/power.ts");
  return { view, power };
}

describe("the password dots", () => {
  test("fill left to right with the password's length, eight in all", async () => {
    const { view } = await load();
    expect(view.PASSWORD_DOT_COUNT).toBe(8);
    expect([0, 1, 2].map((i) => view.dotClassFor(i, "", 2))).toEqual([
      "dot filled",
      "dot filled",
      "dot",
    ]);
  });

  test("empty and shake on a failure, alternating the shake class so a second failure in a row replays it", async () => {
    const { view } = await load();
    expect(view.dotClassFor(0, "authentication failed", 5)).toBe("dot");
    expect(view.dotsClassFor("authentication failed", 1, "locked")).toBe(
      "dots no1",
    );
    expect(view.dotsClassFor("authentication failed", 0, "locked")).toBe(
      "dots no0",
    );
  });

  test("switch to a checking look while the attempt is in flight", async () => {
    const { view } = await load();
    expect(view.dotsClassFor("", 0, "authenticating")).toBe(
      "dots authenticating",
    );
  });
});

describe("the fault line", () => {
  test("always holds text, shown or not, so revealing a fault moves nothing below it", async () => {
    const { view } = await load();
    expect(view.faultSlotFor("")).toEqual({
      className: "fault",
      text: "authentication failed",
    });
    expect(view.faultSlotFor("could not sign in")).toEqual({
      className: "fault shown",
      text: "could not sign in",
    });
  });
});

describe("the power keys", () => {
  test("F11 hibernates and F12 powers off, because powering the machine off must not need a mouse", async () => {
    const { power } = await load();
    const keys = { F11: 111, F12: 112 };
    expect(power.powerVerbForKey(111, keys)?.label).toBe("Hibernate");
    expect(power.powerVerbForKey(112, keys)?.label).toBe("Power off");
    expect(power.powerVerbForKey(1, keys)).toBeUndefined();
  });
});
