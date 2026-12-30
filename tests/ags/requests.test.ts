import { describe, expect, test, vi } from "vitest";

async function loadRequests() {
  vi.resetModules();
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  const gio = await import("./stubs/gi/Gio.ts");
  hyprland.resetFakeHyprland();
  hyprland.fakeHyprland.monitors = [
    {
      id: 1,
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
      activeWorkspace: { id: 1 },
    },
  ];
  gio.spawnedSubprocesses.length = 0;
  const requests =
    await import("../../assets/home/.config/ags/common/requests.ts");
  const windowMenu =
    await import("../../assets/home/.config/ags/common/window-menu.ts");
  const windowContext =
    await import("../../assets/home/.config/ags/common/window-context.ts");
  const systemMenu =
    await import("../../assets/home/.config/ags/common/system-menu.ts");
  const runner = await import("../../assets/home/.config/ags/common/runner.ts");
  const viz =
    await import("../../assets/home/.config/ags/common/workspace-viz.ts");
  let now = 10_000;
  const handle = requests.createRequestHandler(() => now);
  const send = (request: string) => {
    const replies: string[] = [];
    handle(request.split(" "), (reply) => replies.push(reply));
    return replies;
  };
  return {
    send,
    advance: (ms: number) => {
      now += ms;
    },
    windowMenu,
    windowContext,
    systemMenu,
    runner,
    viz,
  };
}

describe("ags requests", () => {
  test("every verb replies exactly once, because an unanswered request leaves the Hyprland bind hanging and the overlay stuck", async () => {
    const { send } = await loadRequests();
    for (const verb of [
      "window-menu-open",
      "window-menu-close",
      "window-menu-next",
      "window-menu-prev",
      "window-context-cursor-up",
      "window-context-cursor-down",
      "window-context-activate",
      "window-volume-up",
      "window-volume-down",
      "window-volume-mute-toggle",
      "focused-volume-up",
      "focused-volume-down",
      "focused-volume-mute-toggle",
      "global-audio-activate",
      "runner-open",
      "runner-close",
      "system-menu-open",
      "system-menu-close",
      "pairing-accept",
      "pairing-accept-always",
      "pairing-decline",
      "notifications-dismiss",
      "notifications-newer",
      "notifications-older",
      "workspace-layout-changed",
      "volume-up",
      "volume-down",
      "volume-mute-toggle",
      "mic-mute-toggle",
      "brightness-up",
      "brightness-down",
      "radio-toggle",
      "bluetooth-toggle",
      "pips-pop-out",
      "pips-close",
      "not-a-verb",
    ]) {
      expect(send(verb)).toHaveLength(1);
    }
  });

  test("hardware keys reply at once with the action they queued, so a hand-run ags request shows what ran", async () => {
    const { send } = await loadRequests();
    expect(send("volume-up")).toEqual(["volume-raised"]);
    expect(send("bluetooth-toggle")).toEqual(["bluetooth-toggled"]);
  });

  test("an unknown verb is echoed back", async () => {
    const { send } = await loadRequests();
    expect(send("frobnicate")).toEqual(["unknown: frobnicate"]);
  });
});

describe("holding Alt", () => {
  test("opens the window menu and the audio router together and closes the system menu", async () => {
    const { send, windowMenu, windowContext, systemMenu } =
      await loadRequests();
    send("system-menu-open");
    expect(send("window-menu-open")).toEqual(["open"]);
    expect(windowMenu.windowMenuOpen()).toBe(true);
    expect(windowContext.windowContextOpen()).toBe(true);
    expect(systemMenu.systemMenuOpen()).toBe(false);
  });

  test("a second Alt press within 350ms cycles the PiP instead of reopening the peek", async () => {
    const { send, advance, windowMenu } = await loadRequests();
    send("window-menu-open");
    send("window-menu-close");
    advance(200);
    expect(send("window-menu-open")).toEqual(["cycle"]);
    expect(windowMenu.windowMenuOpen()).toBe(false);
  });

  test("stays closed when a quick tap's release arrives before its press, because an open peek leaves every pip unfocusable", async () => {
    const { send, windowMenu, windowContext } = await loadRequests();
    send("window-menu-close 2");
    expect(send("window-menu-open 1")).toEqual(["overtaken"]);
    expect(windowMenu.windowMenuOpen()).toBe(false);
    expect(windowContext.windowContextOpen()).toBe(false);
  });

  test("stays open when the previous tap's release arrives late", async () => {
    const { send, advance, windowMenu } = await loadRequests();
    send("window-menu-open 1");
    advance(1000);
    send("window-menu-open 3");
    expect(send("window-menu-close 2")).toEqual(["overtaken"]);
    expect(windowMenu.windowMenuOpen()).toBe(true);
  });

  test("still counts an overtaken press, so two quick taps cycle the PiP in any arrival order", async () => {
    const { send, advance } = await loadRequests();
    send("window-menu-close 2");
    send("window-menu-open 1");
    advance(200);
    send("window-menu-close 4");
    expect(send("window-menu-open 3")).toEqual(["cycle"]);
  });

  test("a third quick press starts a fresh double-press window instead of cycling again", async () => {
    const { send, advance } = await loadRequests();
    send("window-menu-open");
    advance(100);
    send("window-menu-open");
    advance(100);
    expect(send("window-menu-open")).toEqual(["open"]);
  });

  test("two deliberate presses further apart both open the peek", async () => {
    const { send, advance } = await loadRequests();
    send("window-menu-open");
    advance(400);
    expect(send("window-menu-open")).toEqual(["open"]);
  });
});

describe("adding Shift to a held Alt", () => {
  test("shows the audio card for every window beside the system menu, and releasing Shift returns to the window's card", async () => {
    const { send, windowContext, systemMenu } = await loadRequests();
    send("window-menu-open");
    send("system-menu-open");
    expect(windowContext.audioScope()).toBe("global");
    expect(windowContext.windowContextOpen()).toBe(true);
    expect(send("window-menu-open")).toEqual(["open"]);
    expect(windowContext.audioScope()).toBe("window");
    expect(systemMenu.systemMenuOpen()).toBe(false);
  });

  test("never counts a quick Shift chord as a double Alt press, so a global volume step does not move the PiP", async () => {
    const { send, advance } = await loadRequests();
    send("window-menu-open");
    advance(50);
    send("system-menu-open");
    advance(50);
    expect(send("window-menu-open")).toEqual(["open"]);
  });

  test("closes everything when Alt is released first", async () => {
    const { send, windowContext, systemMenu } = await loadRequests();
    send("system-menu-open");
    send("system-menu-close");
    expect(systemMenu.systemMenuOpen()).toBe(false);
    expect(windowContext.windowContextOpen()).toBe(false);
    expect(windowContext.audioScope()).toBe("window");
  });
});

describe("switching windows with Tab", () => {
  test("keeps the window menu up when Shift is added to go backwards, because Shift alone would open the system menu over it", async () => {
    const { send, windowMenu, systemMenu } = await loadRequests();
    send("window-menu-open");
    send("window-menu-next");
    expect(send("system-menu-open")).toEqual(["switching"]);
    send("window-menu-prev");
    expect([windowMenu.windowMenuOpen(), systemMenu.systemMenuOpen()]).toEqual([
      true,
      false,
    ]);
  });

  test("replaces the system menu when Tab comes after Alt+Shift, so going backwards can also be the first step", async () => {
    const { send, windowMenu, windowContext, systemMenu } =
      await loadRequests();
    send("system-menu-open");
    send("window-menu-prev");
    expect([windowMenu.windowMenuOpen(), systemMenu.systemMenuOpen()]).toEqual([
      true,
      false,
    ]);
    expect(windowContext.audioScope()).toBe("window");
  });

  test("never counts letting go of Shift as a double Alt press, so going backwards quickly does not move the PiP", async () => {
    const { send, advance } = await loadRequests();
    send("window-menu-open");
    advance(50);
    send("window-menu-next");
    send("system-menu-open");
    advance(50);
    expect(send("window-menu-open")).toEqual(["open"]);
  });

  test.each(["window-menu-close", "system-menu-close"])(
    "ends when Alt is released with %s, so the next Alt+Shift opens the system menu again",
    async (release) => {
      const { send } = await loadRequests();
      send("window-menu-open");
      send("window-menu-next");
      send(release);
      expect(send("system-menu-open")).toEqual(["open"]);
    },
  );
});

describe("the other overlays", () => {
  test("the system menu replaces the Alt-hold peek, and releasing Shift reopens the peek", async () => {
    const { send, windowMenu, systemMenu, advance } = await loadRequests();
    send("window-menu-open");
    send("system-menu-open");
    expect([windowMenu.windowMenuOpen(), systemMenu.systemMenuOpen()]).toEqual([
      false,
      true,
    ]);
    advance(1000);
    send("window-menu-open");
    expect([windowMenu.windowMenuOpen(), systemMenu.systemMenuOpen()]).toEqual([
      true,
      false,
    ]);
  });

  test("the runner closes the Alt-hold peek and outlives the Alt release", async () => {
    const { send, windowMenu, runner } = await loadRequests();
    send("window-menu-open");
    send("runner-open");
    send("window-menu-close");
    expect([windowMenu.windowMenuOpen(), runner.runnerOpen()]).toEqual([
      false,
      true,
    ]);
  });

  test("a workspace layout change bumps the tick the monitor plate re-reads", async () => {
    const { send, viz } = await loadRequests();
    const before = viz.layoutTick();
    send("workspace-layout-changed");
    expect(viz.layoutTick()).toBe(before + 1);
  });
});
