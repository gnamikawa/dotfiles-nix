import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";

async function load() {
  vi.resetModules();
  const plate =
    await import("../../assets/home/.config/ags/common/monitor-plate.ts");
  const bar =
    await import("../../assets/home/.config/ags/common/bar-status.ts");
  const nm = (await import("./stubs/gi/NM.ts")).default;
  return { plate, bar, nm };
}

describe("the monitor plate's width", () => {
  test("matches its stylesheet, because the window menu is placed right beside it", async () => {
    const { plate } = await load();
    const css = readFileSync(
      new URL(
        "../../assets/home/.config/ags/components/monitor-id/monitor-id.css",
        import.meta.url,
      ),
      "utf8",
    );
    const rule = css.match(/\.monitor-plate \{([^}]*)\}/)![1];
    const minWidth = Number(rule.match(/min-width: (\d+)px/)![1]);
    const sidePadding = Number(rule.match(/padding: \d+px (\d+)px/)![1]);
    const border = Number(rule.match(/border: (\d+)px/)![1]);
    expect(plate.PLATE_WIDTH_PX).toBe(minWidth + 2 * (sidePadding + border));
  });
});

describe("the monitor plate's grid", () => {
  test("grows from one big number to 1×2, 2×2 and 3×3, so one workspace and nine never look like the same widget", async () => {
    const { plate } = await load();
    expect([1, 2, 3, 4, 5, 9].map((n) => plate.gridShape(n).sizeClass)).toEqual(
      [1, 2, 4, 4, 9, 9],
    );
  });

  test("leaves trailing cells empty, so how full a screen is stays visible", async () => {
    const { plate } = await load();
    expect(plate.plateGrid([3, 1, 2], 2)?.rows).toEqual([
      [
        { id: 1, current: false },
        { id: 2, current: true },
      ],
      [{ id: 3, current: false }, null],
    ]);
  });

  test("shows at most nine workspaces, because a tenth cannot be drawn legibly at plate size", async () => {
    const { plate } = await load();
    const grid = plate.plateGrid([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 10);
    expect(grid?.rows.flat().map((cell) => cell?.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  test("shows nothing for a monitor with no workspaces", async () => {
    const { plate } = await load();
    expect(plate.plateGrid([], null)).toBeNull();
  });

  test("shows the layout tag only for a non-default layout and keeps its last text while fading out, so it never flashes dwindle", async () => {
    const { plate } = await load();
    expect(plate.showsLayoutTag("monocle")).toBe(true);
    expect(plate.showsLayoutTag("dwindle")).toBe(false);
    expect(plate.layoutTagTextKeepingLastShown("", "monocle")).toBe("monocle");
    expect(plate.layoutTagTextKeepingLastShown("monocle", "dwindle")).toBe(
      "monocle",
    );
  });
});

describe("the bar's Wi-Fi glyph", () => {
  const connected = (overrides: object = {}) => ({
    hasDevice: true,
    enabled: true,
    state: 100,
    connectivity: 4,
    strength: 80,
    connectionName: "home",
    ...overrides,
  });

  test("ramps with signal strength while online", async () => {
    const { bar } = await load();
    expect(
      [80, 60, 30, 10].map((strength) =>
        bar.wifiIconFor(connected({ strength })),
      ),
    ).toEqual(["wifi", "wifi-high", "wifi-low", "wifi-zero"]);
    expect(bar.wifiTooltipFor(connected())).toBe("home · 80%");
  });

  test("shows connected-without-internet as its own state", async () => {
    const { bar, nm } = await load();
    const limited = connected({ connectivity: nm.ConnectivityState.LIMITED });
    expect(bar.wifiIconFor(limited)).toBe("wifi-zero");
    expect(bar.wifiTooltipFor(limited)).toBe("home — no internet");
  });

  test("names why there is no connection", async () => {
    const { bar, nm } = await load();
    expect(bar.wifiTooltipFor(connected({ hasDevice: false }))).toBe(
      "No Wi-Fi adapter",
    );
    expect(bar.wifiTooltipFor(connected({ enabled: false }))).toBe("Wi-Fi off");
    expect(
      bar.wifiTooltipFor(connected({ state: nm.DeviceState.PREPARE })),
    ).toBe("Connecting…");
    expect(bar.wifiIconFor(connected({ state: nm.DeviceState.FAILED }))).toBe(
      "wifi-off",
    );
  });
});

describe("the bar's network glyph", () => {
  const wifi = (overrides: object = {}) => ({
    hasDevice: true,
    enabled: true,
    state: 100,
    connectivity: 4,
    strength: 80,
    connectionName: "home",
    ...overrides,
  });
  const up = (kind: "wifi" | "ethernet" | "tether", primary = false) => ({
    kind,
    state: 100,
    primary,
  });

  test("shows the link NetworkManager routes traffic through, even when another link would rank higher", async () => {
    const { bar } = await load();
    const view = bar.networkView(
      [up("ethernet"), up("wifi", true)],
      wifi({ strength: 30 }),
    );
    expect(view.icon).toBe("wifi-low");
  });

  test("ranks ethernet, then iPhone, then Wi-Fi while NetworkManager names no primary connection", async () => {
    const { bar } = await load();
    expect(
      bar.networkView([up("wifi"), up("tether"), up("ethernet")], wifi()).icon,
    ).toBe("ethernet-port");
    expect(bar.networkView([up("wifi"), up("tether")], wifi()).icon).toBe(
      "smartphone",
    );
  });

  test("draws one dash per working link with the one in use filled first, so parallel links show at a glance", async () => {
    const { bar } = await load();
    expect(
      bar.networkView([up("wifi"), up("ethernet"), up("tether", true)], wifi())
        .dashes,
    ).toEqual([true, false, false]);
  });

  test("draws no dashes for a single link, because one dash says nothing the icon does not", async () => {
    const { bar } = await load();
    expect(bar.networkView([up("wifi", true)], wifi()).dashes).toEqual([]);
  });

  test("leaves out links that are not up yet, because a cable that is still connecting carries nothing", async () => {
    const { bar, nm } = await load();
    const view = bar.networkView(
      [up("wifi", true), { ...up("ethernet"), state: nm.DeviceState.PREPARE }],
      wifi(),
    );
    expect(view.dashes).toEqual([]);
    expect(view.tooltipMarkup).toBe("<b>Wi-Fi</b>");
  });

  test("lists the working links one per line, the one in use first and in bold", async () => {
    const { bar } = await load();
    expect(
      bar.networkView([up("wifi"), up("tether"), up("ethernet", true)], wifi())
        .tooltipMarkup,
    ).toBe("<b>Ethernet</b>\niPhone\nWi-Fi");
  });

  test("says when the link in use has no internet", async () => {
    const { bar, nm } = await load();
    const view = bar.networkView(
      [up("tether", true), up("wifi")],
      wifi({ connectivity: nm.ConnectivityState.LIMITED }),
    );
    expect(view.tooltipMarkup).toBe("<b>iPhone</b> — no internet\nWi-Fi");
  });

  test("falls back to the Wi-Fi glyph and its reason while no link is up", async () => {
    const { bar } = await load();
    const view = bar.networkView([], wifi({ enabled: false }));
    expect(view).toEqual({
      icon: "wifi-off",
      dashes: [],
      tooltipMarkup: "Wi-Fi off",
    });
  });
});

describe("the bar's Bluetooth and battery glyphs", () => {
  test("Bluetooth shows off, on and connected", async () => {
    const { bar } = await load();
    expect(bar.bluetoothIconFor(false, false)).toBe("bluetooth-off");
    expect(bar.bluetoothIconFor(true, false)).toBe("bluetooth");
    expect(bar.bluetoothIconFor(true, true)).toBe("bluetooth-connected");
  });

  test("the battery ramps by charge and shows charging over everything", async () => {
    const { bar } = await load();
    expect(
      [0.1, 0.3, 0.6, 0.9].map((f) => bar.batteryIconFor(f, false)),
    ).toEqual([
      "battery-warning",
      "battery-low",
      "battery-medium",
      "battery-full",
    ]);
    expect(bar.batteryIconFor(0.1, true)).toBe("battery-charging");
    expect(bar.batteryTooltipFor(1, true)).toBe("Fully charged");
    expect(bar.batteryTooltipFor(0.42, false)).toBe("42% remaining");
  });
});
