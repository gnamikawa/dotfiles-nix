import { describe, expect, test, vi } from "vitest";

function window(address: string, floating: boolean, workspaceId: number) {
  return { address, floating, workspace: { id: workspaceId } };
}

async function loadDimmer(arrange: {
  clients: unknown[];
  focused?: string;
  cursor?: { x: number; y: number } | null;
}) {
  vi.resetModules();
  const gio = await import("./stubs/gi/Gio.ts");
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  hyprland.resetFakeHyprland();
  hyprland.fakeHyprland.monitors = [
    { activeWorkspace: { id: 1 } },
    { activeWorkspace: { id: 2 } },
  ];
  hyprland.fakeHyprland.clients = arrange.clients;
  hyprland.fakeHyprland.focusedClient = arrange.focused
    ? { address: arrange.focused }
    : null;
  hyprland.fakeHyprland.cursor_position =
    arrange.cursor === undefined ? { x: 5, y: 6 } : arrange.cursor;
  gio.spawnedSubprocesses.length = 0;
  const dimmer =
    await import("../../assets/home/.config/ags/services/floating-dimmer/index.ts");
  return {
    dimmer,
    hyprland: hyprland.fakeHyprland,
    batches: () =>
      gio.spawnedSubprocesses.map((spawn) =>
        (spawn.argv[2] ?? "")
          .split(" ; ")
          .map((line) => line.replace(/^dispatch /, "")),
      ),
  };
}

const prop = (address: string, name: string, value: string) =>
  `hl.dsp.window.set_prop({ window = "address:${address}", prop = "${name}", value = "${value}" })`;

describe("the Alt-hold floating-window dimmer", () => {
  test("fades visible floating windows through opacity_inactive, so Hyprland keeps the focused one bright by itself", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
    });
    dimmer.enableFloatingDimmer();
    expect(batches()[0]).toContain(prop("0xa", "opacity_inactive", "0.15"));
  });

  test("makes unfocused floating windows click-through, so clicks reach the tiled window beneath", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xa", true, 1), window("0xb", true, 2)],
      focused: "0xb",
    });
    dimmer.enableFloatingDimmer();
    expect(batches()[0]).toContain(prop("0xa", "no_focus", "true"));
    expect(batches()[0]).toContain(prop("0xb", "no_focus", "false"));
  });

  test("leaves tiled windows and floating windows on hidden workspaces alone", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xtiled", false, 1), window("0xhidden", true, 9)],
    });
    dimmer.enableFloatingDimmer();
    expect(batches()).toEqual([]);
  });

  test("pokes the cursor in place after changing flags, because Hyprland keeps the pointer latched onto the old surface otherwise", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
    });
    dimmer.enableFloatingDimmer();
    expect(batches()[0]?.at(-1)).toBe("hl.dsp.cursor.move({ x = 5, y = 6 })");
  });

  test("skips the poke when the cursor position is unknown, so the cursor never jumps", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
      cursor: null,
    });
    dimmer.enableFloatingDimmer();
    expect(batches()[0]?.some((line) => line.includes("cursor.move"))).toBe(
      false,
    );
  });

  test("re-applies when focus moves, so the newly focused floating window becomes clickable", async () => {
    const { dimmer, hyprland, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
    });
    dimmer.enableFloatingDimmer();
    hyprland.focusedClient = { address: "0xa" };
    hyprland.emit("notify::focused-client");
    expect(batches()[1]).toContain(prop("0xa", "no_focus", "false"));
  });

  test("restores every window it touched on release, even one that has since left the screen", async () => {
    const { dimmer, hyprland, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
    });
    dimmer.enableFloatingDimmer();
    hyprland.clients = [window("0xa", true, 9)];
    dimmer.disableFloatingDimmer();
    expect(batches()[1]).toEqual([
      prop("0xa", "opacity_inactive", "1.0"),
      prop("0xa", "no_focus", "false"),
      "hl.dsp.cursor.move({ x = 5, y = 6 })",
    ]);
  });

  test("ignores a second enable or a disable while off", async () => {
    const { dimmer, batches } = await loadDimmer({
      clients: [window("0xa", true, 1)],
    });
    dimmer.disableFloatingDimmer();
    dimmer.enableFloatingDimmer();
    dimmer.enableFloatingDimmer();
    expect(batches()).toHaveLength(1);
  });
});
