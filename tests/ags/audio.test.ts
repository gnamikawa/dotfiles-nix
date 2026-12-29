import { describe, expect, test, vi } from "vitest";

async function loadAudio(levels: number[]) {
  vi.resetModules();
  const wp = await import("./stubs/gi/AstalWp.ts");
  const glib = await import("./stubs/gi/GLib.ts");
  const speakers = levels.map((level, i) => new wp.FakeNode(i + 1, level));
  const proxy = wp.fakeAudio.defaultSpeaker;
  wp.fakeAudio.speakers = speakers;
  Object.assign(proxy, { id: 1, volume: levels[0], mute: false });
  const audio = await import("../../assets/home/.config/ags/common/audio.ts");
  return {
    audio,
    wp,
    speakers,
    proxy,
    levels: () => speakers.map((s) => s.volume),
    becomeReady: () => {
      wp.fakeWireplumber.emit("ready");
      proxy.volume = speakers[0].volume;
      glib.advanceFakeClock(500);
    },
    wait: (ms: number) => glib.advanceFakeClock(ms),
  };
}

describe("the one volume every device shares", () => {
  test("starts at the quietest device's level, so a headset never jumps up to a louder speaker's", async () => {
    const { levels, becomeReady } = await loadAudio([1, 0.79, 0.56]);
    becomeReady();
    expect(levels()).toEqual([0.56, 0.56, 0.56]);
  });

  test("ignores a device turned all the way down when picking the start, so one silent device cannot silence the rest", async () => {
    const { levels, becomeReady } = await loadAudio([0.8, 0]);
    becomeReady();
    expect(levels()).toEqual([0.8, 0.8]);
  });

  test("moves and mutes every device together", async () => {
    const { audio, speakers, levels, becomeReady } = await loadAudio([
      0.5, 0.5,
    ]);
    becomeReady();
    expect(audio.stepGlobalVolume(1)).toEqual({ level: 0.55, muted: false });
    expect(levels()).toEqual([0.55, 0.55]);
    audio.toggleGlobalMute();
    expect(speakers.map((s) => s.mute)).toEqual([true, true]);
  });

  test("stays between 0 and 100%", async () => {
    const { audio } = await loadAudio([1]);
    expect(audio.steppedLevel(0.98, 1)).toBe(1);
    expect(audio.steppedLevel(0.02, -1)).toBe(0);
  });

  test("is given to a device the moment it connects", async () => {
    const { wp, becomeReady } = await loadAudio([0.4]);
    becomeReady();
    const headset = new wp.FakeNode(9, 1);
    wp.fakeAudio.emit("speaker-added", headset);
    expect(headset.volume).toBe(0.4);
  });

  test("follows a change made on the device itself, such as the volume control on an earbud", async () => {
    const { proxy, speakers, levels, becomeReady } = await loadAudio([
      0.5, 0.5,
    ]);
    becomeReady();
    speakers[0].volume = proxy.volume = 0.7;
    proxy.emit("notify::volume");
    expect(levels()).toEqual([0.7, 0.7]);
  });

  test("ignores late echoes of its own changes, so holding the key never steps backwards", async () => {
    const { audio, proxy, levels, becomeReady } = await loadAudio([0.5, 0.5]);
    becomeReady();
    audio.stepGlobalVolume(1);
    audio.stepGlobalVolume(1);
    proxy.volume = 0.55;
    proxy.emit("notify::volume");
    expect(levels()).toEqual([0.6, 0.6]);
  });

  test("settles on what the default device ended at, so dragging a mixer slider leaves no device behind", async () => {
    const { proxy, speakers, levels, becomeReady, wait } = await loadAudio([
      0.5, 0.5,
    ]);
    becomeReady();
    for (const level of [0.6, 0.7, 0.8]) {
      speakers[0].volume = proxy.volume = level;
      proxy.emit("notify::volume");
    }
    wait(500);
    expect(levels()).toEqual([0.8, 0.8]);
  });

  test("never follows the default speaker before PipeWire assigns one, because it reads as muted at 0% until then", async () => {
    const { proxy, speakers, levels, becomeReady, wait } = await loadAudio([
      0.5,
    ]);
    Object.assign(proxy, { id: 0, volume: 0, mute: true });
    becomeReady();
    Object.assign(proxy, { volume: 0 });
    wait(500);
    expect(levels()).toEqual([0.5]);
    expect(speakers[0].mute).toBe(false);
  });
});

describe("choosing the global device", () => {
  test("makes it the default and unpins every window, so they all move to it and follow the next choice too", async () => {
    const { audio, wp, speakers } = await loadAudio([1, 1]);
    const streams = [new wp.FakeNode(20), new wp.FakeNode(21)];
    wp.fakeAudio.streams = streams;
    audio.makeGlobalDevice(speakers[1] as never);
    expect(speakers[1].isDefault).toBe(true);
    expect(streams.map((s) => s.targetSerial)).toEqual([-1, -1]);
  });
});

describe("one window's volume", () => {
  test("lives on its streams and not on the device, so it follows the window to another device", async () => {
    const { audio, wp, levels } = await loadAudio([1]);
    const stream = new wp.FakeNode(20, 0.5);
    audio.stepVolumeOf([stream] as never, 1);
    audio.toggleMuteOf([stream] as never);
    expect([stream.volume, stream.mute]).toEqual([0.55, true]);
    expect(levels()).toEqual([1]);
  });

  test("brings a window's several streams to one level and one mute state", async () => {
    const { audio, wp } = await loadAudio([1]);
    const streams = [new wp.FakeNode(20, 0.5), new wp.FakeNode(21, 0.9, true)];
    audio.stepVolumeOf(streams as never, -1);
    expect(streams.map((s) => s.volume)).toEqual([0.45, 0.45]);
    audio.toggleMuteOf(streams as never);
    expect(streams.map((s) => s.mute)).toEqual([true, true]);
  });

  test("is left alone when the window makes no sound", async () => {
    const { audio } = await loadAudio([1]);
    expect(() => audio.stepVolumeOf([], 1)).not.toThrow();
    expect(() => audio.toggleMuteOf([])).not.toThrow();
  });
});
