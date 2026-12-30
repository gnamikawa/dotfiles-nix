import { describe, expect, test, vi } from "vitest";

const PRIMARY = {
  id: 1,
  x: 0,
  y: 0,
  width: 1920,
  height: 1080,
  description: "Primary Display",
  activeWorkspace: { id: 10 },
};
const MEDIA = {
  id: 2,
  x: -2560,
  y: 0,
  width: 2560,
  height: 1440,
  description: "Media Display",
  activeWorkspace: { id: 20 },
};
const CORNER_X = PRIMARY.width - 426 - 41;

function client(overrides: Record<string, unknown>) {
  return {
    address: "0xnew",
    initialClass: "firefox",
    initialTitle: "Picture-in-Picture",
    title: "Picture-in-Picture",
    floating: false,
    monitor: { id: PRIMARY.id },
    workspace: { id: PRIMARY.activeWorkspace.id },
    x: 100,
    y: 100,
    width: 800,
    height: 600,
    fullscreen: 0,
    ...overrides,
  };
}

function live(overrides: Record<string, unknown>) {
  return {
    address: "0xnew",
    initialClass: "firefox",
    initialTitle: "Picture-in-Picture",
    floating: false,
    monitor: PRIMARY.id,
    workspace: { id: PRIMARY.activeWorkspace.id },
    at: [100, 100],
    size: [800, 600],
    fullscreen: 0,
    ...overrides,
  };
}

async function loadAdapter(arrange: {
  monitors: unknown[];
  clients?: unknown[];
  satelliteDescription?: string;
}) {
  vi.resetModules();
  const gio = await import("./stubs/gi/Gio.ts");
  const glib = await import("./stubs/gi/GLib.ts");
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  gio.fakeFiles.clear();
  if (arrange.satelliteDescription) {
    gio.fakeFiles.set(
      `${glib.FAKE_CONFIG_DIR}/generated/ags/window-orchestrator.json`,
      JSON.stringify({ monitors: { satellite: arrange.satelliteDescription } }),
    );
  }
  hyprland.resetFakeHyprland();
  hyprland.fakeHyprland.monitors = arrange.monitors;
  hyprland.fakeHyprland.clients = arrange.clients ?? [];
  const adapter =
    await import("../../assets/home/.config/ags/services/window-orchestrator/policies/firefox-pip.ts");
  return {
    adapter,
    hyprland: hyprland.fakeHyprland,
    sentBatches: () =>
      gio.spawnedSubprocesses.map((spawn) => spawn.argv[2] ?? ""),
  };
}

describe("recognising a Firefox PiP", () => {
  test("uses the initial class and title, because the live title can change to the video's own title", async () => {
    const renamed = client({ title: "Some Video - YouTube" });
    const { adapter, sentBatches } = await loadAdapter({ monitors: [PRIMARY] });
    adapter.handle(renamed as never);
    expect(sentBatches()).toHaveLength(1);
  });

  test("accepts an initial title that already names the video, because Firefox may name the window before it is mapped", async () => {
    const named = client({ initialTitle: "Picture-in-Picture — Some Video" });
    const { adapter, sentBatches } = await loadAdapter({ monitors: [PRIMARY] });
    adapter.handle(named as never);
    expect(sentBatches()).toHaveLength(1);
  });

  test("ignores a window whose initial title is not Picture-in-Picture, even if its live title is", async () => {
    const lookalike = client({ initialTitle: "Mozilla Firefox" });
    const { adapter, sentBatches } = await loadAdapter({ monitors: [PRIMARY] });
    adapter.handle(lookalike as never);
    expect(sentBatches()).toEqual([]);
  });
});

describe("placing a new PiP", () => {
  test("docks it on the monitor at 0,0, which system-nix pins as the primary output", async () => {
    const { adapter, sentBatches } = await loadAdapter({
      monitors: [MEDIA, PRIMARY],
    });
    adapter.handle(client({}) as never);
    expect(sentBatches()[0]).toContain(`x = ${CORNER_X}, y = 82`);
  });

  test("does not count itself among the PiPs already on the primary, because Astal may already list the newcomer", async () => {
    const newcomer = client({});
    const { adapter, sentBatches } = await loadAdapter({
      monitors: [PRIMARY],
      clients: [newcomer],
    });
    adapter.handle(newcomer as never);
    expect(sentBatches()[0]).toContain(`x = ${CORNER_X}, y = 82`);
  });

  test("tiles an extra PiP on the media output named by its hyprctl description in the host config", async () => {
    const docked = client({ address: "0xdocked" });
    const { adapter, sentBatches } = await loadAdapter({
      monitors: [PRIMARY, MEDIA],
      clients: [docked],
      satelliteDescription: MEDIA.description,
    });
    adapter.handle(client({}) as never);
    expect(sentBatches()[0]).toContain(
      `workspace = ${MEDIA.activeWorkspace.id}`,
    );
  });

  test("cascades an extra PiP on the primary when the host config names no media output", async () => {
    const docked = client({ address: "0xdocked" });
    const { adapter, sentBatches } = await loadAdapter({
      monitors: [PRIMARY, MEDIA],
      clients: [docked],
    });
    adapter.handle(client({}) as never);
    expect(sentBatches()[0]).toContain(`x = ${CORNER_X - 40}, y = ${82 + 40}`);
  });
});

describe("popping out every video at once", () => {
  test("puts each new PiP on the media output, even the first, so none covers the primary", async () => {
    const { adapter, sentBatches } = await loadAdapter({
      monitors: [PRIMARY, MEDIA],
      satelliteDescription: MEDIA.description,
    });
    adapter.sendNewPipsToTheSatellite(true);
    adapter.handle(client({}) as never);
    adapter.sendNewPipsToTheSatellite(false);
    adapter.handle(client({}) as never);
    expect(sentBatches()[0]).toContain(
      `workspace = ${MEDIA.activeWorkspace.id}`,
    );
    expect(sentBatches()[1]).toContain(`x = ${CORNER_X}, y = 82`);
  });

  test("also moves PiPs that were already open, and keeps the focus", async () => {
    const { adapter, hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY, MEDIA],
      satelliteDescription: MEDIA.description,
    });
    hyprland.liveClients = [
      live({ address: "0xdocked", floating: true }),
      live({ address: "0xthere", monitor: MEDIA.id }),
    ];
    hyprland.focusedClient = { address: "0xeditor" };
    adapter.sendEveryPipToTheSatellite();
    const [batch] = sentBatches();
    expect(batch).toContain(
      `address:0xdocked", workspace = ${MEDIA.activeWorkspace.id}`,
    );
    expect(batch).not.toContain("0xthere");
    expect(batch).toContain('hl.dsp.focus({ window = "address:0xeditor" })');
  });

  test("changes nothing on a host without a media output", async () => {
    const { adapter, hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY],
    });
    hyprland.liveClients = [live({ floating: true })];
    adapter.sendEveryPipToTheSatellite();
    expect(sentBatches()).toEqual([]);
    adapter.sendNewPipsToTheSatellite(true);
    adapter.handle(client({}) as never);
    expect(sentBatches()[0]).toContain(`x = ${CORNER_X}, y = 82`);
  });
});

describe("the window orchestrator", () => {
  test("routes each new window through the PiP policy, and subscribes only once however often it is started", async () => {
    const { hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY],
    });
    const orchestrator =
      await import("../../assets/home/.config/ags/services/window-orchestrator/index.ts");

    orchestrator.startWindowOrchestrator();
    orchestrator.startWindowOrchestrator();
    hyprland.emit("client-added", client({}));

    expect(sentBatches()).toHaveLength(1);
  });
});

describe("cycling the Primary PiP", () => {
  test("restores focus and cursor in the same batch, because moving a PiP to another monitor warps them onto it", async () => {
    const focused = { address: "0xeditor" };
    const { adapter, hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY],
    });
    hyprland.liveClients = [live({ address: "0xtiled" })];
    hyprland.focusedClient = focused;
    hyprland.cursor_position = { x: 5, y: 6 };

    adapter.cyclePrimaryPip();

    const batch = sentBatches()[0] ?? "";
    expect(batch).toContain('hl.dsp.focus({ window = "address:0xeditor" })');
    expect(
      batch.endsWith("dispatch hl.dsp.cursor.move({ x = 5, y = 6 })"),
    ).toBe(true);
  });

  test("brings a dragged Primary back instead of swapping it, reading its position from Hyprland because Astal gets no event for a drag", async () => {
    const corner = { x: CORNER_X, y: 82, width: 426, height: 240 };
    const { adapter, hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY, MEDIA],
      clients: [
        client({ address: "0xprimary", floating: true, ...corner }),
        client({ address: "0xtiled", monitor: { id: MEDIA.id } }),
      ],
      satelliteDescription: MEDIA.description,
    });
    hyprland.liveClients = [
      live({
        address: "0xprimary",
        floating: true,
        at: [700, 400],
        size: [426, 240],
      }),
      live({ address: "0xtiled", monitor: MEDIA.id }),
    ];

    adapter.cyclePrimaryPip();

    const batch = sentBatches()[0] ?? "";
    expect(batch).toContain(
      `window = "address:0xprimary", x = ${CORNER_X}, y = 82`,
    );
    expect(batch).not.toContain("0xtiled");
  });

  test("uses Astal's cached positions when Hyprland's socket is busy, so the key still does something", async () => {
    const { adapter, hyprland, sentBatches } = await loadAdapter({
      monitors: [PRIMARY],
      clients: [client({ address: "0xtiled" })],
    });
    vi.spyOn(hyprland, "message").mockReturnValueOnce("");
    adapter.cyclePrimaryPip();
    expect(sentBatches()[0]).toContain("0xtiled");
  });

  test("sends nothing when there is no PiP, so pressing the key repeatedly costs nothing", async () => {
    const { adapter, sentBatches } = await loadAdapter({ monitors: [PRIMARY] });
    adapter.cyclePrimaryPip();
    expect(sentBatches()).toEqual([]);
  });
});
