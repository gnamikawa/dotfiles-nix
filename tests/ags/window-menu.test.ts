import { beforeEach, describe, expect, test, vi } from "vitest";

const MONITOR = { id: 1, activeWorkspace: { id: 5 } };

function window(overrides: Record<string, unknown>) {
  return {
    address: "0x1",
    x: 0,
    y: 0,
    pinned: false,
    workspace: { id: 5 },
    monitor: { id: 1 },
    ...overrides,
  };
}

async function loadWindowMenu(clients: unknown[], focusedAddress?: string) {
  vi.resetModules();
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  const gio = await import("./stubs/gi/Gio.ts");
  hyprland.resetFakeHyprland();
  hyprland.fakeHyprland.focusedMonitor = MONITOR;
  hyprland.fakeHyprland.clients = clients;
  hyprland.fakeHyprland.focusedClient = focusedAddress
    ? { address: focusedAddress }
    : null;
  gio.spawnedSubprocesses.length = 0;
  const windowMenu =
    await import("../../assets/home/.config/ags/common/window-menu.ts");
  return {
    windowMenu,
    focusedTo: () =>
      gio.spawnedSubprocesses.map(
        (spawn) =>
          spawn.argv[2]?.match(
            /hl\.dsp\.focus\(\{ window = "address:(\w+)"/,
          )?.[1],
      ),
  };
}

describe("the peek's window list", () => {
  beforeEach(() => vi.resetModules());

  test("shows the focused monitor's workspace plus windows pinned on that monitor, because a pinned window's own workspace lags after a switch", async () => {
    const onWorkspace = window({ address: "0xa" });
    const pinnedElsewhere = window({
      address: "0xb",
      pinned: true,
      workspace: { id: 2 },
    });
    const otherWorkspace = window({ address: "0xc", workspace: { id: 2 } });
    const { windowMenu } = await loadWindowMenu([
      onWorkspace,
      pinnedElsewhere,
      otherWorkspace,
    ]);
    expect(windowMenu.peekClients().map((c) => c.address)).toEqual([
      "0xa",
      "0xb",
    ]);
  });

  test("lists a pinned window on the current workspace once", async () => {
    const pinnedHere = window({ address: "0xa", pinned: true });
    const { windowMenu } = await loadWindowMenu([pinnedHere, pinnedHere]);
    expect(windowMenu.peekClients()).toHaveLength(1);
  });

  test("orders windows top to bottom, then left to right, then by address, so the list and Tab cycling agree frame to frame", async () => {
    const { windowMenu } = await loadWindowMenu([
      window({ address: "0xd", x: 0, y: 100 }),
      window({ address: "0xc", x: 50, y: 0 }),
      window({ address: "0xb", x: 0, y: 0 }),
      window({ address: "0xa", x: 0, y: 0 }),
    ]);
    expect(windowMenu.peekClients().map((c) => c.address)).toEqual([
      "0xa",
      "0xb",
      "0xc",
      "0xd",
    ]);
  });

  test("is empty when no monitor is focused", async () => {
    const { windowMenu } = await loadWindowMenu([window({})]);
    const hyprland = await import("./stubs/gi/AstalHyprland.ts");
    hyprland.fakeHyprland.focusedMonitor = null;
    expect(windowMenu.peekClients()).toEqual([]);
  });
});

describe("cycling the window menu", () => {
  const list = [
    window({ address: "0xa", y: 0 }),
    window({ address: "0xb", y: 10 }),
    window({ address: "0xc", y: 20 }),
  ];

  test("moves focus to the next row and wraps at the end", async () => {
    const { windowMenu, focusedTo } = await loadWindowMenu(list, "0xc");
    windowMenu.cycleWindowMenu(1);
    expect(focusedTo()).toEqual(["0xa"]);
  });

  test("moves focus up with -1", async () => {
    const { windowMenu, focusedTo } = await loadWindowMenu(list, "0xb");
    windowMenu.cycleWindowMenu(-1);
    expect(focusedTo()).toEqual(["0xa"]);
  });

  test("starts from the top when focus is outside the list, so Tab never dead-ends", async () => {
    const { windowMenu, focusedTo } = await loadWindowMenu(list, "0xelsewhere");
    windowMenu.cycleWindowMenu(1);
    expect(focusedTo()).toEqual(["0xb"]);
  });

  test("adds the 0x prefix some Hyprland builds leave off", async () => {
    const { windowMenu } = await loadWindowMenu([]);
    expect(windowMenu.addressOf({ address: "abc" } as never)).toBe("0xabc");
  });
});
