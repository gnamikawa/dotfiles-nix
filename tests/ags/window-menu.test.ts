import { readFileSync } from "node:fs";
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

function cssRule(selector: string) {
  const url =
    "../../assets/home/.config/ags/components/window-menu/window-menu.css";
  const css = readFileSync(new URL(url, import.meta.url), "utf8");
  const body = css.split(`\n${selector} {`)[1]!.split("}")[0]!;
  const px = (property: string) =>
    Number(body.match(new RegExp(`\\s${property}: (\\d+)px`))?.[1] ?? 0);
  return { body, px };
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

describe("the window menu's rows", () => {
  test("scroll so the focused window stays in view with rows around it, and stop at either end", async () => {
    const { windowMenu } = await loadWindowMenu([]);
    const top = (current: number) => windowMenu.rowScrolledToTop(current, 100);
    expect([0, 2, 3, 50, 97, 99].map(top)).toEqual([0, 0, 1, 48, 94, 94]);
    expect(windowMenu.rowScrolledToTop(3, 4)).toBe(0);
  });

  test("start at the top when the focused window is not listed", async () => {
    const { windowMenu } = await loadWindowMenu([]);
    expect(windowMenu.rowScrolledToTop(-1, 100)).toBe(0);
  });

  test("are left out for a single window, because there is nothing to switch to", async () => {
    const one = await loadWindowMenu([window({ address: "0xa" })]);
    expect(one.windowMenu.menuWindows()).toEqual([]);
    const two = await loadWindowMenu([
      window({ address: "0xa" }),
      window({ address: "0xb" }),
    ]);
    expect(two.windowMenu.menuWindows()).toHaveLength(2);
  });

  test("take the space the stylesheet gives them, because the audio card is placed from these numbers", async () => {
    const { windowMenu } = await loadWindowMenu([]);
    const rowCss = cssRule(".window-menu-row");
    const frameCss = cssRule(".window-menu");
    const across = 2 * frameCss.px("padding");
    const border = frameCss.px("border");
    expect(rowCss.px("min-height") + 2 * rowCss.px("padding")).toBe(
      windowMenu.ROW_HEIGHT_PX,
    );
    expect(windowMenu.menuHeight(2)).toBe(
      2 * windowMenu.ROW_HEIGHT_PX + across + 2 * border,
    );
    expect(windowMenu.menuHeight(100)).toBe(
      windowMenu.menuHeight(windowMenu.VISIBLE_ROWS),
    );
    expect(windowMenu.MENU_WIDTH_PX).toBe(
      frameCss.px("min-width") + across + border,
    );
  });
});

describe("the window menu's frame", () => {
  test("has no border or round corners on its left side, because it is attached to the monitor's edge", () => {
    const { body } = cssRule(".window-menu");
    expect(body).toContain("border-left: none;");
    expect(body).toMatch(/border-radius: 0 \S+ \S+ 0;/);
  });
});

describe("clicking a window in the menu", () => {
  test("puts the cursor back where it was, because Hyprland moves it to the middle of the focused window", async () => {
    const { windowMenu } = await loadWindowMenu([]);
    const hyprland = await import("./stubs/gi/AstalHyprland.ts");
    const gio = await import("./stubs/gi/Gio.ts");
    hyprland.fakeHyprland.cursor_position = { x: 210, y: 930 };
    windowMenu.focusClickedWindow({ address: "0xa" } as never);
    expect(gio.spawnedSubprocesses[0]?.argv[2]).toMatch(
      /hl\.dsp\.focus\(.*"address:0xa".*hl\.dsp\.cursor\.move\(\{ x = 210, y = 930 \}\)$/,
    );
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
