import { describe, expect, test, vi } from "vitest";

async function loadWindowContext() {
  vi.resetModules();
  const glib = await import("./stubs/gi/GLib.ts");
  const gio = await import("./stubs/gi/Gio.ts");
  const hyprland = await import("./stubs/gi/AstalHyprland.ts");
  hyprland.resetFakeHyprland();
  gio.spawnedSubprocesses.length = 0;
  const module =
    await import("../../assets/home/.config/ags/common/window-context.ts");
  return { module, glib, gio, hyprland: hyprland.fakeHyprland };
}

const MONITOR = { monX: 0, monY: 0, monW: 1920, monH: 1080, connector: "DP-1" };

describe("placing the router card", () => {
  test("goes right of the focused window when it fits", async () => {
    const { module } = await loadWindowContext();
    expect(
      module.computePlacement({
        ...MONITOR,
        pid: 1,
        x: 100,
        y: 50,
        w: 800,
        h: 600,
      }),
    ).toEqual({ connector: "DP-1", marginLeft: 908, marginTop: 50 });
  });

  test("goes left when the right side is too narrow", async () => {
    const { module } = await loadWindowContext();
    expect(
      module.computePlacement({
        ...MONITOR,
        pid: 1,
        x: 1000,
        y: 0,
        w: 800,
        h: 600,
      }).marginLeft,
    ).toBe(1000 - 340 - 8);
  });

  test("overlays the window's corner when neither side fits, so a wrong size guess never clips the card", async () => {
    const { module } = await loadWindowContext();
    expect(
      module.computePlacement({
        ...MONITOR,
        pid: 1,
        x: 10,
        y: 0,
        w: 1900,
        h: 600,
      }).marginLeft,
    ).toBe(18);
  });

  test("uses margins relative to the window's own monitor, because layer-shell margins are per output", async () => {
    const { module } = await loadWindowContext();
    expect(
      module.computePlacement({
        ...MONITOR,
        monX: -2560,
        pid: 1,
        x: -2460,
        y: 1000,
        w: 800,
        h: 600,
      }),
    ).toEqual({ connector: "DP-1", marginLeft: 908, marginTop: 1080 - 240 });
  });
});

describe("placing the global card", () => {
  test("centres it under the bar, because it belongs to no window", async () => {
    const { module } = await loadWindowContext();
    expect(module.computeGlobalPlacement("DP-1", 1920, 80)).toEqual({
      connector: "DP-1",
      marginLeft: 790,
      marginTop: 80,
    });
  });
});

describe("a window without sound", () => {
  test("has no streams to show, so its card stays hidden", async () => {
    const { module, hyprland } = await loadWindowContext();
    hyprland.focusedClient = { pid: 5, title: "nvim ." };
    expect(module.focusedStreams()).toEqual([]);
    expect(module.focusedSound()).toBeNull();
  });
});

describe("the router's keyboard cursor", () => {
  test("wraps any raw value into the row range, so the highlight and Alt+Return agree", async () => {
    const { module } = await loadWindowContext();
    expect(module.wrapCursor(-1, 3)).toBe(2);
    expect(module.wrapCursor(7, 3)).toBe(1);
    expect(module.wrapCursor(0, 0)).toBe(-1);
  });

  test("moves freely and is wrapped only when read", async () => {
    const { module } = await loadWindowContext();
    module.nudgeCursor(-1);
    module.nudgeCursor(-1);
    expect(module.cursorIndex()).toBe(-2);
  });
});

describe("matching a window's audio streams", () => {
  const NEVER_REPORTED = 0;
  const ERROR = -1;
  const firefox = {
    class: "firefox",
    pid: 100,
    title: "Lo-fi beats - YouTube — Mozilla Firefox",
  };

  test("narrows to the stream whose media name is in the window title, so the visible tab is routed and not its siblings", async () => {
    const { module } = await loadWindowContext();
    const youtube = { id: 1, state: NEVER_REPORTED };
    const otherTab = { id: 2, state: NEVER_REPORTED };
    const info = new Map([
      [1, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: true }],
      [2, { pid: 100, mediaName: "TETR.IO", playing: true }],
    ]);
    expect(
      module.matchStreamsToWindow([youtube, otherTab], info, firefox).acting,
    ).toEqual([youtube]);
  });

  test("includes idle streams, so audio can be routed before you press play", async () => {
    const { module } = await loadWindowContext();
    const idle = { id: 1, state: NEVER_REPORTED };
    const info = new Map([
      [1, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: false }],
    ]);
    expect(module.matchStreamsToWindow([idle], info, firefox).acting).toEqual([
      idle,
    ]);
  });

  test("excludes streams in an error state, which cannot be retargeted", async () => {
    const { module } = await loadWindowContext();
    const broken = { id: 1, state: ERROR };
    const info = new Map([
      [1, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: true }],
    ]);
    expect(module.matchStreamsToWindow([broken], info, firefox).acting).toEqual(
      [],
    );
  });

  test("falls back to a process's only stream when no title matches, as for Discord", async () => {
    const { module } = await loadWindowContext();
    const discord = { id: 1, state: NEVER_REPORTED };
    const info = new Map([
      [1, { pid: 200, mediaName: "WEBRTC VoiceEngine", playing: true }],
    ]);
    expect(
      module.matchStreamsToWindow([discord], info, {
        class: "discord",
        pid: 200,
        title: "#general",
      }).acting,
    ).toEqual([discord]);
  });

  test("routes nothing when several streams share the process and none matches the title, so one tab never steals another's speaker", async () => {
    const { module } = await loadWindowContext();
    const info = new Map([
      [1, { pid: 100, mediaName: "TETR.IO", playing: true }],
      [2, { pid: 100, mediaName: "Spotify Web", playing: true }],
    ]);
    expect(
      module.matchStreamsToWindow(
        [
          { id: 1, state: NEVER_REPORTED },
          { id: 2, state: NEVER_REPORTED },
        ],
        info,
        { class: "firefox", pid: 100, title: "Inbox - Outlook" },
      ).acting,
    ).toEqual([]);
  });

  describe("of a browser with several windows", () => {
    const info = new Map([
      [1, { pid: 100, mediaName: "(3) Tab video - YouTube", playing: true }],
      [2, { pid: 100, mediaName: "Popped-out video", playing: true }],
      [3, { pid: 100, mediaName: "Another pop-out", playing: true }],
      [4, { pid: 100, mediaName: "Paused video", playing: false }],
    ]);
    const streams = [1, 2, 3, 4].map((id) => ({ id, state: NEVER_REPORTED }));
    const pip = { class: "firefox", pid: 100, title: "Picture-in-Picture" };
    const tabWindow = "(7) Tab video - YouTube — Mozilla Firefox";

    async function match(
      window: typeof pip,
      others: { titles: string[]; chosen: number[] },
      chosen?: number,
    ) {
      const { module } = await loadWindowContext();
      const { acting, choices } = module.matchStreamsToWindow(
        streams,
        info,
        window,
        others,
        chosen,
      );
      return {
        acting: acting.map((s) => s.id),
        choices: choices.map((s) => s.id),
      };
    }

    test("acts on one video for a picture-in-picture window, never on all of them, and offers the rest as choices", async () => {
      expect(await match(pip, { titles: [tabWindow], chosen: [] })).toEqual({
        acting: [2],
        choices: [1, 2, 3],
      });
    });

    test("skips a video another picture-in-picture window was already given", async () => {
      const others = { titles: [tabWindow, pip.title], chosen: [2] };
      expect((await match(pip, others)).acting).toEqual([3]);
    });

    test("keeps the video you chose for that window, even while it is paused", async () => {
      const others = { titles: [tabWindow], chosen: [] };
      expect((await match(pip, others, 1)).acting).toEqual([1]);
      expect((await match(pip, others, 4)).acting).toEqual([4]);
    });

    test("gives a silent tab nothing even when only one video exists, because that video is in the other window", async () => {
      const { module } = await loadWindowContext();
      const { acting } = module.matchStreamsToWindow(
        [streams[1]],
        info,
        { ...pip, title: "Inbox — Mozilla Firefox" },
        { titles: [pip.title], chosen: [] },
      );
      expect(acting).toEqual([]);
    });
  });

  test("ignores YouTube's unread count, because the stream keeps the count from when it started", async () => {
    const { module } = await loadWindowContext();
    const video = { id: 1, state: NEVER_REPORTED };
    const other = { id: 2, state: NEVER_REPORTED };
    const info = new Map([
      [
        1,
        { pid: 100, mediaName: "(995) Flat Lighting - YouTube", playing: true },
      ],
      [2, { pid: 100, mediaName: "TETR.IO", playing: true }],
    ]);
    expect(
      module.matchStreamsToWindow([video, other], info, {
        class: "firefox",
        pid: 100,
        title: "(1098) Flat Lighting - YouTube — Mozilla Firefox",
      }).acting,
    ).toEqual([video]);
  });

  test("ignores other processes' streams and windows without a process", async () => {
    const { module } = await loadWindowContext();
    const info = new Map([
      [1, { pid: 300, mediaName: "Lo-fi beats - YouTube", playing: true }],
    ]);
    expect(
      module.matchStreamsToWindow(
        [{ id: 1, state: NEVER_REPORTED }],
        info,
        firefox,
      ).acting,
    ).toEqual([]);
    expect(
      module.matchStreamsToWindow(
        [{ id: 1, state: NEVER_REPORTED }],
        info,
        null,
      ).acting,
    ).toEqual([]);
  });
});

describe("reading pw-dump", () => {
  test("keeps only audio output streams that name their process, with their media name", async () => {
    const { module } = await loadWindowContext();
    const dump = JSON.stringify([
      {
        id: 41,
        info: {
          state: "running",
          props: {
            "media.class": "Stream/Output/Audio",
            "application.process.id": 100,
            "media.name": "Lo-fi beats - YouTube",
          },
        },
      },
      { id: 42, info: { props: { "media.class": "Audio/Sink" } } },
      {
        id: 43,
        info: { props: { "media.class": "Stream/Output/Audio" } },
      },
    ]);
    expect(module.parsePwDumpStreams(dump)).toEqual(
      new Map([
        [41, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: true }],
      ]),
    );
  });

  test("takes a missing process from the stream's client, because ALSA apps such as DaVinci Resolve name it only there", async () => {
    const { module } = await loadWindowContext();
    const dump = JSON.stringify([
      { id: 139, info: { props: { "application.process.id": 763855 } } },
      {
        id: 120,
        info: {
          props: {
            "media.class": "Stream/Output/Audio",
            "client.id": 139,
            "media.name": "ALSA Playback",
          },
        },
      },
    ]);
    expect(module.parsePwDumpStreams(dump)).toEqual(
      new Map([
        [120, { pid: 763855, mediaName: "ALSA Playback", playing: false }],
      ]),
    );
  });

  test("returns nothing for a broken snapshot, so the previous index stays instead of emptying mid-play", async () => {
    const { module } = await loadWindowContext();
    expect(module.parsePwDumpStreams("{not json")).toBeUndefined();
    expect(module.parsePwDumpStreams("{}")).toBeUndefined();
  });
});

describe("the focused window's live geometry", () => {
  test("is parsed from hyprctl's active window and its monitor", async () => {
    const { module } = await loadWindowContext();
    const monitors = [
      { id: 1, x: 0, y: 0, width: 1920, height: 1080, name: "DP-1" },
    ];
    expect(
      module.parseActiveWindow(
        JSON.stringify({ at: [10, 20], size: [300, 200], monitor: 1, pid: 7 }),
        monitors,
      ),
    ).toEqual({ pid: 7, x: 10, y: 20, w: 300, h: 200, ...MONITOR });
    expect(module.parseActiveWindow("{}", monitors)).toBeNull();
    expect(module.parseActiveWindow("not json", monitors)).toBeUndefined();
  });

  test("is polled every 32ms only while the peek is open, because Hyprland sends no event while a window is dragged", async () => {
    const { module, glib, gio } = await loadWindowContext();
    const hyprctlCalls = () =>
      gio.spawnedSubprocesses.filter((spawn) => spawn.argv[0] === "hyprctl")
        .length;
    module.liveGeom.subscribe(() => {});
    expect(hyprctlCalls()).toBe(0);

    module.setWindowContextOpen(true);
    expect(hyprctlCalls()).toBe(1);
    await Promise.resolve();
    glib.advanceFakeClock(32);
    expect(hyprctlCalls()).toBe(2);

    module.setWindowContextOpen(false);
    await Promise.resolve();
    glib.advanceFakeClock(320);
    expect(hyprctlCalls()).toBe(2);
    expect(module.liveGeom()).toBeNull();
  });
});
