import { describe, expect, test, vi } from "vitest";

async function freshModules() {
  vi.resetModules();
  const glib = await import("./stubs/gi/GLib.ts");
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  hyprland.resetFakeHyprland();
  return { glib, hyprland: hyprland.fakeHyprland };
}

describe("the OSD", () => {
  test("shows the content it was handed and hides itself after 1.5 seconds", async () => {
    const { glib } = await freshModules();
    const osd = await import("../../assets/home/.config/ags/common/osd.ts");

    osd.showOsd({ kind: "volume", level: 40 });
    expect(osd.osdOpen()).toBe(true);
    expect(osd.osdContent()).toEqual({ kind: "volume", level: 40 });

    glib.advanceFakeClock(1500);
    expect(osd.osdOpen()).toBe(false);
  });

  test("stays up while a key is held, because every press restarts the hide timer instead of flickering", async () => {
    const { glib } = await freshModules();
    const osd = await import("../../assets/home/.config/ags/common/osd.ts");

    osd.showOsd({ kind: "volume", level: 40 });
    glib.advanceFakeClock(1000);
    osd.showOsd({ kind: "volume", level: 45 });
    glib.advanceFakeClock(1000);

    expect(osd.osdOpen()).toBe(true);
    expect(glib.pendingTimerCount()).toBe(1);
  });
});

describe("the monitor plate signal", () => {
  test("blinks on every workspace switch and hides after 900ms", async () => {
    const { glib, hyprland } = await freshModules();
    const viz =
      await import("../../assets/home/.config/ags/common/workspace-viz.ts");

    hyprland.emit("notify::focused-workspace");
    expect(viz.workspaceVizOpen()).toBe(true);
    glib.advanceFakeClock(900);
    expect(viz.workspaceVizOpen()).toBe(false);
  });

  test("stays open while Alt is held, so every screen shows its workspace during the peek", async () => {
    await freshModules();
    const viz =
      await import("../../assets/home/.config/ags/common/workspace-viz.ts");
    const windowMenu =
      await import("../../assets/home/.config/ags/common/window-menu.ts");

    windowMenu.setWindowMenuOpen(true);
    expect(viz.workspaceVizOpen()).toBe(true);
  });

  test("counts layout changes, because Hyprland sends no event when the layout toggle changes a workspace rule", async () => {
    await freshModules();
    const viz =
      await import("../../assets/home/.config/ags/common/workspace-viz.ts");

    const before = viz.layoutTick();
    viz.bumpLayoutTick();
    expect(viz.layoutTick()).toBe(before + 1);
  });
});

describe("the power verbs", () => {
  test("call systemctl by absolute path, because neither greetd's PAM environment nor the lock may depend on PATH", async () => {
    await freshModules();
    const power = await import("../../assets/home/.config/ags/common/power.ts");
    expect(power.VERBS.map((verb) => verb.command)).toEqual([
      "/run/current-system/sw/bin/systemctl hibernate",
      "/run/current-system/sw/bin/systemctl poweroff",
    ]);
  });

  test("log a failed spawn instead of throwing, because a failed shutdown has no recovery to show", async () => {
    const { glib } = await freshModules();
    const power = await import("../../assets/home/.config/ags/common/power.ts");
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    glib.failingCommandLines.add("broken");

    expect(() => power.run("broken")).not.toThrow();
    expect(errors).toHaveBeenCalledOnce();
    errors.mockRestore();
  });
});
