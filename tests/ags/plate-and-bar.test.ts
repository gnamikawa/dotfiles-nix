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

describe("the bar's wired glyph", () => {
  const link = (overrides: object = {}) => ({
    kind: "ethernet" as const,
    state: 100,
    ...overrides,
  });

  test("is hidden while no cable or phone is plugged in, because an unplugged port is not news", async () => {
    const { bar, nm } = await load();
    expect(
      bar.shownWiredLink([
        link({ state: nm.DeviceState.UNAVAILABLE }),
        link({ state: nm.DeviceState.UNMANAGED }),
      ]),
    ).toBeNull();
    expect(bar.shownWiredLink([])).toBeNull();
  });

  test("shows the link that carries traffic when both ethernet and an iPhone are plugged in", async () => {
    const { bar, nm } = await load();
    const tether = link({ kind: "tether", state: nm.DeviceState.ACTIVATED });
    expect(
      bar.shownWiredLink([
        link({ state: nm.DeviceState.DISCONNECTED }),
        tether,
      ]),
    ).toBe(tether);
  });

  test("tells an iPhone tether apart from an ethernet cable", async () => {
    const { bar } = await load();
    expect(bar.wiredIconFor(link())).toBe("ethernet-port");
    expect(bar.wiredIconFor(link({ kind: "tether" }))).toBe("smartphone");
  });

  test("names the link and why it is not online", async () => {
    const { bar, nm } = await load();
    const FULL = nm.ConnectivityState.FULL;
    expect(bar.wiredTooltipFor(link(), FULL)).toBe("Ethernet");
    expect(bar.wiredTooltipFor(link({ kind: "tether" }), FULL)).toBe(
      "iPhone tether",
    );
    expect(bar.wiredTooltipFor(link(), nm.ConnectivityState.LIMITED)).toBe(
      "Ethernet — no internet",
    );
    expect(
      bar.wiredTooltipFor(link({ state: nm.DeviceState.PREPARE }), FULL),
    ).toBe("Ethernet — connecting…");
    expect(
      bar.wiredTooltipFor(link({ state: nm.DeviceState.DISCONNECTED }), FULL),
    ).toBe("Ethernet — not connected");
    expect(
      bar.wiredTooltipFor(link({ state: nm.DeviceState.FAILED }), FULL),
    ).toBe("Ethernet — connection failed");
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
