import { describe, expect, test, vi } from "vitest";

async function loadAudio(levels: number[]) {
  vi.resetModules();
  const wp = await import("./stubs/gi/AstalWp.ts");
  const glib = await import("./stubs/gi/GLib.ts");
  const speakers = levels.map((level, i) => new wp.FakeNode(i + 1, level));
  wp.fakeAudio.speakers = speakers;
  const audio = await import("../../assets/home/.config/ags/common/audio.ts");
  return {
    audio,
    wp,
    speakers,
    levels: () => speakers.map((s) => s.volume),
    wait: (ms: number) => glib.advanceFakeClock(ms),
  };
}

describe("a volume step", () => {
  test("changes only the device it is given, because several devices can play at once", async () => {
    const { audio, speakers, levels } = await loadAudio([0.5, 0.8]);
    audio.stepVolumeOf([speakers[1]] as never, -1);
    audio.toggleMuteOf([speakers[1]] as never);
    expect(levels()).toEqual([0.5, 0.75]);
    expect(speakers.map((s) => s.mute)).toEqual([false, true]);
  });

  test("stays between 0 and 100%", async () => {
    const { audio } = await loadAudio([1]);
    expect(audio.steppedLevel(0.98, 1)).toBe(1);
    expect(audio.steppedLevel(0.02, -1)).toBe(0);
  });

  test("builds on the last one even while PipeWire still reports the old level, so holding the key never loses steps", async () => {
    const { audio, speakers, levels } = await loadAudio([0.5]);
    audio.stepVolumeOf(speakers as never, 1);
    speakers[0].volume = 0.5;
    audio.stepVolumeOf(speakers as never, 1);
    expect(levels()).toEqual([0.6]);
  });

  test("starts from the device's own level once it has settled, so an earbud's volume control is respected", async () => {
    const { audio, speakers, levels, wait } = await loadAudio([0.5]);
    audio.stepVolumeOf(speakers as never, 1);
    wait(500);
    speakers[0].volume = 0.3;
    audio.stepVolumeOf(speakers as never, 1);
    expect(levels()).toEqual([0.35]);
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
