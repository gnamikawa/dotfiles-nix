import { readFileSync } from "node:fs";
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

describe("placing the audio card", () => {
  const CARD = { w: 300, h: 160 };

  async function place(window: {
    x: number;
    y: number;
    w: number;
    h: number;
    monX?: number;
  }) {
    const { module } = await loadWindowContext();
    return module.computePlacement({ ...MONITOR, pid: 1, ...window }, CARD);
  }

  test("goes inside the window's bottom right corner when it fits, so it is clear which window it belongs to and the window menu has the top left", async () => {
    expect(await place({ x: 100, y: 50, w: 800, h: 600 })).toEqual({
      connector: "DP-1",
      screenEdge: "left",
      marginFromEdge: 900 - 8 - 300,
      marginTop: 650 - 8 - 160,
    });
  });

  test("counts only the part of the window that is on screen, so a window dragged past an edge never takes the card with it", async () => {
    expect(await place({ x: 1500, y: 700, w: 800, h: 600 })).toMatchObject({
      marginFromEdge: 1920 - 8 - 300,
      marginTop: 1080 - 8 - 160,
    });
    expect(await place({ x: 1800, y: 50, w: 800, h: 600 })).toMatchObject({
      screenEdge: "right",
      marginFromEdge: 1920 - 1800 + 8,
    });
  });

  test("goes right of a window too small to hold it", async () => {
    expect(await place({ x: 100, y: 50, w: 250, h: 140 })).toMatchObject({
      screenEdge: "left",
      marginFromEdge: 358,
      marginTop: 50,
    });
  });

  test("goes left when the right side is too narrow, measured from the right screen edge, so the gap to a docked pip is the same however wide the card is", async () => {
    expect(await place({ x: 1640, y: 82, w: 250, h: 140 })).toMatchObject({
      screenEdge: "right",
      marginFromEdge: 1920 - 1640 + 8,
      marginTop: 82,
    });
  });

  test("goes below or above a window that is wide but too short to hold it", async () => {
    expect(await place({ x: 10, y: 100, w: 1900, h: 100 })).toMatchObject({
      marginFromEdge: 10,
      marginTop: 208,
    });
    expect(await place({ x: 10, y: 970, w: 1900, h: 100 })).toMatchObject({
      marginFromEdge: 10,
      marginTop: 970 - 8 - 160,
    });
  });

  test("stays on screen beside a small window at the bottom edge", async () => {
    expect(await place({ x: 100, y: 1000, w: 250, h: 80 })).toMatchObject({
      marginTop: 1080 - 160,
    });
  });

  test("uses margins relative to the window's own monitor, because layer-shell margins are per output", async () => {
    expect(
      await place({ monX: -2560, x: -2460, y: 50, w: 800, h: 600 }),
    ).toMatchObject({ marginFromEdge: 900 - 8 - 300 });
  });
});

describe("the audio card next to other parts of the shell", () => {
  const CARD = { w: 300, h: 160 };
  const MENU = { left: 0, top: 80, right: 475, bottom: 234 };
  const OSD = { left: 1768, top: 990, right: 1888, bottom: 1048 };

  async function topAt(
    area: typeof MENU,
    side: "above" | "below",
    window: { x: number; y: number; w: number; h: number },
  ) {
    const { module } = await loadWindowContext();
    const geometry = { ...MONITOR, pid: 1, ...window };
    const placement = module.computePlacement(geometry, CARD);
    return module.clearOf(area, side, placement, geometry, CARD).marginTop;
  }

  test("moves below the window menu for a small window in the monitor's top left, so neither covers the other", async () => {
    const small = { x: 21, y: 62, w: 400, h: 300 };
    expect(await topAt(MENU, "below", small)).toBe(234 + 8);
  });

  test("moves above the OSD when its window reaches the monitor's bottom right, so neither covers the other", async () => {
    const full = { x: 21, y: 62, w: 1878, h: 997 };
    expect(await topAt(OSD, "above", full)).toBe(990 - 8 - 160);
  });

  test("stays in its window's corner when nothing is in the way", async () => {
    const window = { x: 21, y: 62, w: 929, h: 997 };
    const inCorner = 62 + 997 - 8 - 160;
    expect(await topAt(MENU, "below", window)).toBe(inCorner);
    expect(await topAt(OSD, "above", window)).toBe(inCorner);
  });

  test("knows the OSD's size from the stylesheet and its widest content, the fader", async () => {
    const osd = await import("../../assets/home/.config/ags/common/osd.ts");
    const css = readFileSync(
      new URL(
        "../../assets/home/.config/ags/components/osd/osd.css",
        import.meta.url,
      ),
      "utf8",
    );
    const px = (selector: string, pattern: RegExp) =>
      Number(
        css.split(`\n${selector} {`)[1]!.split("}")[0]!.match(pattern)![1],
      );
    const border = px(".osd-plate", /border: (\d+)px/);
    const minHeight = px(".osd-plate", /min-height: (\d+)px/);
    const paddingY = px(".osd-plate", /padding: (\d+)px/);
    const paddingX = px(".osd-plate", /padding: \d+px (\d+)px/);
    const track = px(".osd-fader-track", /min-width: (\d+)px/);
    const iconAndGap = 18 + 8;
    expect(osd.OSD_HEIGHT_PX).toBe(minHeight + 2 * (paddingY + border));
    expect(osd.OSD_WIDTH_PX).toBe(iconAndGap + track + 2 * (paddingX + border));
  });
});

describe("a card that Hyprland itself keeps on its window", () => {
  const CARD = { w: 300, h: 160 };

  async function offsetAt(x: number, y: number, w = 800, h = 600) {
    const { module } = await loadWindowContext();
    const geometry = { ...MONITOR, pid: 1, x, y, w, h };
    const placement = module.computePlacement(geometry, CARD);
    return module.offsetFromWindow(placement, geometry, CARD);
  }

  test("is placed from the window's corner, so its offset stays the same while the window is dragged", async () => {
    expect(await offsetAt(100, 50)).toEqual({ x: 492, y: 432 });
    expect(await offsetAt(640, 300)).toEqual({ x: 492, y: 432 });
  });

  test("gets the same place outside a small window as it would from the screen edge", async () => {
    expect(await offsetAt(100, 50, 250, 140)).toEqual({ x: 258, y: 0 });
    expect(await offsetAt(1640, 82, 250, 140)).toEqual({ x: -308, y: 0 });
  });

  test("is only used when the running Hyprland says it can, because an older one would put the card in the screen's corner", async () => {
    const { module, hyprland } = await loadWindowContext();
    expect(module.hyprlandKeepsLayersOnWindows()).toBe(false);
    hyprland.version = { flags: ["nix"] };
    expect(module.hyprlandKeepsLayersOnWindows()).toBe(false);
    hyprland.version = { flags: ["nix", "layers-follow-windows"] };
    expect(module.hyprlandKeepsLayersOnWindows()).toBe(true);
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

describe("the device cursor", () => {
  async function loadWithDevices() {
    const loaded = await loadWindowContext();
    const wp = await import("./stubs/gi/AstalWp.ts");
    const speakers = [0.2, 0.5, 0.8].map(
      (level, i) => new wp.FakeNode(i + 1, level),
    );
    wp.fakeAudio.speakers = speakers;
    wp.fakeAudio.streams = [];
    Object.assign(wp.fakeAudio.defaultSpeaker, { id: 2, volume: 0.5 });
    return {
      ...loaded,
      wp,
      levels: () => speakers.map((s) => s.volume),
      selected: () => loaded.module.selectedDevice()?.id,
    };
  }

  test("starts on the default device, so the first press changes what you are most likely hearing", async () => {
    const { module, levels, selected } = await loadWithDevices();
    module.showAudioCard("global");
    expect(selected()).toBe(2);
    module.stepDeviceVolume(1);
    expect(levels()).toEqual([0.2, 0.55, 0.8]);
  });

  test("decides which device the global keys change, without making it the default", async () => {
    const { module, wp, levels } = await loadWithDevices();
    module.showAudioCard("global");
    module.nudgeCursor(1);
    module.stepDeviceVolume(-1);
    module.toggleDeviceMute();
    expect(levels()).toEqual([0.2, 0.5, 0.75]);
    expect(wp.fakeAudio.speakers.map((s) => s.mute)).toEqual([
      false,
      false,
      true,
    ]);
    expect(wp.fakeAudio.speakers.some((s) => s.isDefault)).toBe(false);
  });

  test("wraps past either end of the list", async () => {
    const { module, selected } = await loadWithDevices();
    module.showAudioCard("global");
    module.nudgeCursor(1);
    module.nudgeCursor(1);
    expect(selected()).toBe(1);
    module.nudgeCursor(-1);
    expect(selected()).toBe(3);
  });

  test("stays on its device when a window title changes or another device connects, so a held key never jumps to the wrong one", async () => {
    const { module, wp, hyprland, selected } = await loadWithDevices();
    module.showAudioCard("global");
    module.nudgeCursor(1);
    hyprland.emit("event", "windowtitlev2");
    hyprland.emit("notify::focused-client");
    wp.fakeAudio.speakers = [new wp.FakeNode(9, 1), ...wp.fakeAudio.speakers];
    expect(selected()).toBe(3);
  });

  test("goes back to the default device when the card closes, so Shift with a volume key alone never changes a forgotten one", async () => {
    const { module, levels, selected } = await loadWithDevices();
    module.showAudioCard("global");
    module.nudgeCursor(1);
    module.hideAudioCard();
    module.stepDeviceVolume(1);
    expect(levels()).toEqual([0.2, 0.55, 0.8]);
    module.showAudioCard("global");
    expect(selected()).toBe(2);
  });

  test("keeps deciding what the volume keys change after you make a device the default, because the system menu still shows the list", async () => {
    const { module, wp, levels } = await loadWithDevices();
    module.showAudioCard("global");
    module.nudgeCursor(1);
    module.activateCursor("global");
    expect(wp.fakeAudio.speakers[2].isDefault).toBe(true);
    module.nudgeCursor(1);
    module.stepDeviceVolume(1);
    expect(levels()).toEqual([0.25, 0.5, 0.8]);
  });

  test("starts a window's card on the device that window plays through", async () => {
    const { module, wp, hyprland, selected } = await loadWithDevices();
    const stream = new wp.FakeNode(20);
    stream.targetEndpoint = wp.fakeAudio.speakers[2];
    wp.fakeAudio.streams = [stream];
    hyprland.focusedClient = { pid: 5, class: "mpv", title: "film" };
    module.audioStreamIndex.peek().set(20, {
      pid: 5,
      mediaName: "film",
      playing: true,
    });
    module.showAudioCard("window");
    expect(selected()).toBe(3);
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
      module.matchStreamsToWindow([youtube, otherTab], info, firefox),
    ).toEqual([youtube]);
  });

  test("includes idle streams, so audio can be routed before you press play", async () => {
    const { module } = await loadWindowContext();
    const idle = { id: 1, state: NEVER_REPORTED };
    const info = new Map([
      [1, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: false }],
    ]);
    expect(module.matchStreamsToWindow([idle], info, firefox)).toEqual([idle]);
  });

  test("excludes streams in an error state, which cannot be retargeted", async () => {
    const { module } = await loadWindowContext();
    const broken = { id: 1, state: ERROR };
    const info = new Map([
      [1, { pid: 100, mediaName: "Lo-fi beats - YouTube", playing: true }],
    ]);
    expect(module.matchStreamsToWindow([broken], info, firefox)).toEqual([]);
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
      }),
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
      ),
    ).toEqual([]);
  });

  describe("of a browser with several windows", () => {
    const info = new Map([
      [1, { pid: 100, mediaName: "(3) Tab video - YouTube", playing: true }],
      [2, { pid: 100, mediaName: "(3) Cooking - YouTube", playing: true }],
      [3, { pid: 100, mediaName: "Cooking - YouTube Live", playing: true }],
      [4, { pid: 100, mediaName: "Paused video", playing: false }],
    ]);
    const streams = [1, 2, 3, 4].map((id) => ({ id, state: NEVER_REPORTED }));
    const TAB = "(7) Tab video - YouTube — Mozilla Firefox";
    const pip = (video: string) =>
      video ? `Picture-in-Picture — ${video}` : "Picture-in-Picture";

    async function match(title: string, siblings: string[], pool = streams) {
      const { module } = await loadWindowContext();
      const window = { class: "firefox", pid: 100, title };
      return module
        .matchStreamsToWindow(pool, info, window, siblings)
        .map((s) => s.id);
    }

    test("gives each picture-in-picture window its own video, because our Firefox names the window after its tab", async () => {
      const cooking = pip("(7) Cooking - YouTube");
      const live = pip("Cooking - YouTube Live");
      expect(await match(cooking, [TAB, live])).toEqual([2]);
      expect(await match(live, [TAB, cooking])).toEqual([3]);
    });

    describe("carrying the invisible tag our Firefox gives each tab that makes sound", () => {
      const tag = (digit: string) => `\u2064${digit}\u2064`;
      const [ONE, TWO] = [tag("\u2061"), tag("\u2062")];
      const SAME = "Cooking - YouTube";
      const browser = (t: string) => `(7) ${SAME}${t} — Mozilla Firefox`;
      const twins = [5, 6].map((id) => ({ id, state: NEVER_REPORTED }));

      async function matchTwins(title: string, siblings: string[]) {
        const { module } = await loadWindowContext();
        const named = (t: string, playing = true) => ({
          pid: 100,
          mediaName: `(3) ${SAME}${t}`,
          playing,
        });
        const tagged = new Map([
          [5, named(ONE)],
          [6, named(TWO)],
        ]);
        const window = { class: "firefox", pid: 100, title };
        return module
          .matchStreamsToWindow(twins, tagged, window, siblings)
          .map((s) => s.id);
      }

      test("tells apart two windows playing the same video", async () => {
        expect(await matchTwins(browser(ONE), [browser(TWO)])).toEqual([5]);
        expect(await matchTwins(browser(TWO), [browser(ONE)])).toEqual([6]);
      });

      test("gives a private window the only untagged sound, because Firefox never names a private tab's stream", async () => {
        const { module } = await loadWindowContext();
        const unnamed = { pid: 100, mediaName: "AudioStream", playing: true };
        const info = new Map([
          [5, { ...unnamed, mediaName: `${SAME}${ONE}` }],
          [6, unnamed],
        ]);
        const inPrivate = { class: "firefox", pid: 100, title: browser(TWO) };
        expect(
          module.matchStreamsToWindow(twins, info, inPrivate, [browser(ONE)]),
        ).toEqual([twins[1]]);
      });

      test("gives a silent window nothing when the only sound is tagged for another tab", async () => {
        const { module } = await loadWindowContext();
        const info = new Map([
          [5, { pid: 100, mediaName: `${SAME}${ONE}`, playing: true }],
        ]);
        const silent = { class: "firefox", pid: 100, title: "Inbox" };
        expect(module.matchStreamsToWindow([twins[0]], info, silent)).toEqual(
          [],
        );
      });

      test("tells apart two pips of the same video, each still open in its own window", async () => {
        const [first, second] = [ONE, TWO].map((t) => pip(`(7) ${SAME}${t}`));
        const windows = [browser(ONE), browser(TWO)];
        expect(await matchTwins(first, [second, ...windows])).toEqual([5]);
        expect(await matchTwins(second, [first, ...windows])).toEqual([6]);
      });
    });

    test("leaves both alone when two untagged windows share a title, because changing the wrong one is worse", async () => {
      const { module } = await loadWindowContext();
      const same = { pid: 100, mediaName: "Same - YouTube", playing: true };
      const title = "Same - YouTube — Mozilla Firefox";
      const pool = [1, 2].map((id) => ({ id, state: NEVER_REPORTED }));
      const untagged = new Map([
        [1, same],
        [2, same],
      ]);
      const window = { class: "firefox", pid: 100, title };
      expect(
        module.matchStreamsToWindow(pool, untagged, window, [title]),
      ).toEqual([]);
    });

    test("gives an unnamed pip the only playing video even when that tab is still selected in its window", async () => {
      const onlyTab = [streams[0], streams[3]];
      expect(await match(pip(""), [TAB], onlyTab)).toEqual([1]);
    });

    test("finds a paused video by name, so it can be set before you press play", async () => {
      expect(await match(pip("Paused video"), [TAB])).toEqual([4]);
    });

    test("falls back to the only playing video no other window claims, because a stream can keep the previous video's name", async () => {
      const siblings = [TAB, pip("Cooking - YouTube Live")];
      expect(await match(pip("Next video"), siblings)).toEqual([2]);
    });

    test("does nothing when several videos could be the one, because changing another window's sound is worse", async () => {
      expect(await match(pip(""), [TAB])).toEqual([]);
    });

    test("gives a silent tab nothing even when only one video exists, because that video is in the other window", async () => {
      const title = "Inbox — Mozilla Firefox";
      expect(await match(title, [pip("")], [streams[1]])).toEqual([]);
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
      }),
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
      ),
    ).toEqual([]);
    expect(
      module.matchStreamsToWindow(
        [{ id: 1, state: NEVER_REPORTED }],
        info,
        null,
      ),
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
        JSON.stringify({
          address: "0xa",
          at: [10, 20],
          size: [300, 200],
          monitor: 1,
          pid: 7,
        }),
        monitors,
      ),
    ).toEqual({
      address: "a",
      pid: 7,
      x: 10,
      y: 20,
      w: 300,
      h: 200,
      ...MONITOR,
    });
    expect(module.parseActiveWindow("{}", monitors)).toBeNull();
    expect(module.parseActiveWindow("not json", monitors)).toBeUndefined();
  });

  test("belongs to the previous window for a moment after the focus moves, so the card hides until it can open on the new one", async () => {
    const { module, glib, hyprland } = await loadWindowContext();
    const focus = (address: string) => {
      hyprland.focusedClient = { address, pid: 5, title: address };
      hyprland.emit("notify::focused-client");
    };
    const hyprlandReports = (address: string) => {
      hyprland.activeWindow = {
        address: `0x${address}`,
        at: [10, 20],
        size: [300, 200],
        monitor: 1,
      };
    };
    hyprland.monitors = [
      { id: 1, x: 0, y: 0, width: 1920, height: 1080, name: "DP-1" },
    ];
    module.liveGeom.subscribe(() => {});
    focus("a");
    hyprlandReports("a");
    module.setWindowContextOpen(true);
    expect(module.geometryIsOfFocusedWindow()).toBe(false);
    await Promise.resolve();
    expect(module.geometryIsOfFocusedWindow()).toBe(true);

    focus("b");
    hyprlandReports("b");
    expect(module.geometryIsOfFocusedWindow()).toBe(false);
    glib.advanceFakeClock(7);
    await Promise.resolve();
    expect(module.geometryIsOfFocusedWindow()).toBe(true);
    module.setWindowContextOpen(false);
  });

  test("is asked for every frame while the card is open, because Hyprland sends no event while a window is dragged and the card must not trail behind", async () => {
    const { module, glib, gio, hyprland } = await loadWindowContext();
    const timesAsked = () =>
      hyprland.asked.filter((q) => q === "j/activewindow").length;
    hyprland.monitors = [
      { id: 1, x: 0, y: 0, width: 1920, height: 1080, name: "DP-1" },
    ];
    hyprland.activeWindow = { at: [10, 20], size: [300, 200], monitor: 1 };
    module.liveGeom.subscribe(() => {});
    expect(timesAsked()).toBe(0);

    module.setWindowContextOpen(true);
    expect(timesAsked()).toBe(1);
    await Promise.resolve();
    expect(module.liveGeom()).toMatchObject({ x: 10, y: 20 });
    glib.advanceFakeClock(7);
    expect(timesAsked()).toBe(2);
    expect(
      gio.spawnedSubprocesses.filter((s) => s.argv[0] === "hyprctl"),
    ).toEqual([]);

    module.setWindowContextOpen(false);
    await Promise.resolve();
    glib.advanceFakeClock(70);
    expect(timesAsked()).toBe(2);
    expect(module.liveGeom()).toBeNull();
  });
});
