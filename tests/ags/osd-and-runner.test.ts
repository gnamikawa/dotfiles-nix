import { describe, expect, test, vi } from "vitest";

async function load() {
  vi.resetModules();
  const osd = await import("../../assets/home/.config/ags/common/osd.ts");
  const runner = await import("../../assets/home/.config/ags/common/runner.ts");
  return { osd, runner };
}

describe("the OSD's look", () => {
  test("shows volume and brightness as a fader and everything else as a status icon, because the shape follows what is shown", async () => {
    const { osd } = await load();
    expect(["volume", "brightness"].every((k) => osd.isFader(k as never))).toBe(
      true,
    );
    expect(
      ["mic", "bluetooth", "radio"].some((k) => osd.isFader(k as never)),
    ).toBe(false);
  });

  test("lets the icon carry on and off, with an airplane when the radios are off, as on the key itself", async () => {
    const { osd } = await load();
    expect(osd.osdIconFor({ kind: "volume", on: false })).toBe("volume-x");
    expect(osd.osdIconFor({ kind: "volume", on: true })).toBe("volume-2");
    expect(osd.osdIconFor({ kind: "mic", on: false })).toBe("mic-off");
    expect(osd.osdIconFor({ kind: "bluetooth", on: true })).toBe("bluetooth");
    expect(osd.osdIconFor({ kind: "radio", on: false })).toBe("plane");
    expect(osd.osdIconFor({ kind: "radio", on: true })).toBe("radio-tower");
  });

  test("draws the fader fill from the level alone, clamped to the track, with no number shown", async () => {
    const { osd } = await load();
    expect(osd.faderFillPx(50)).toBe(32);
    expect(osd.faderFillPx(150)).toBe(64);
    expect(osd.faderFillPx(-5)).toBe(0);
    expect(osd.faderFillPx(undefined)).toBe(0);
  });
});

describe("the runner", () => {
  test("launches the chosen app without its desktop-entry field codes", async () => {
    const { runner } = await load();
    expect(runner.launchCommandFor({ executable: "firefox %u" }, "fire")).toBe(
      "firefox",
    );
    expect(runner.launchCommandFor({ executable: "gimp %F" }, "gi")).toBe(
      "gimp",
    );
  });

  test("runs the typed text as a command when nothing matches", async () => {
    const { runner } = await load();
    expect(runner.launchCommandFor(undefined, "  htop  ")).toBe("htop");
    expect(runner.launchCommandFor(undefined, "   ")).toBeNull();
  });

  test("keeps the highlight on a real row as results shrink", async () => {
    const { runner } = await load();
    expect(runner.clampSelection(5, 3)).toBe(2);
    expect(runner.clampSelection(5, 0)).toBe(0);
  });

  test("moves the highlight with the arrow keys without leaving the list", async () => {
    const { runner } = await load();
    expect(runner.selectionBelow(2, 3)).toBe(2);
    expect(runner.selectionBelow(0, 0)).toBe(0);
    expect(runner.selectionAbove(0)).toBe(0);
  });

  test("shows at most ten results, like dmenu rather than a screen-tall list", async () => {
    const { runner } = await load();
    expect(runner.MAX_RUNNER_RESULTS).toBe(10);
  });
});
