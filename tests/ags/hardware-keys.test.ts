import { describe, expect, test, vi } from "vitest";

async function loadHardware(commandOutput: Record<string, string> = {}) {
  vi.resetModules();
  const gio = await import("./stubs/gi/Gio.ts");
  const nm = await import("./stubs/gi/NM.ts");
  const bluetooth = await import("./stubs/gi/AstalBluetooth.ts");
  gio.spawnedSubprocesses.length = 0;
  gio.fakeCommandOutput.clear();
  for (const [command, output] of Object.entries(commandOutput)) {
    gio.fakeCommandOutput.set(command, output);
  }
  nm.fakeNetworkManager.wireless_enabled = true;
  bluetooth.fakeBluetooth.powered = true;
  bluetooth.fakeBluetooth.toggles = 0;
  const hardware =
    await import("../../assets/home/.config/ags/common/hardware.ts");
  const osd = await import("../../assets/home/.config/ags/common/osd.ts");
  return {
    hardware,
    osd,
    nm: nm.fakeNetworkManager,
    bluetooth: bluetooth.fakeBluetooth,
    commands: () => gio.spawnedSubprocesses.map((spawn) => spawn.argv),
  };
}

describe("volume keys", () => {
  async function loadAtLevel(volume: number) {
    const loaded = await loadHardware();
    const wp = await import("./stubs/gi/AstalWp.ts");
    wp.fakeAudio.defaultSpeaker.volume = volume;
    return loaded;
  }

  test("step the default device by 5% and show the new level", async () => {
    const { hardware, osd } = await loadAtLevel(0.4);
    hardware.volumeUp();
    expect(osd.osdContent()).toEqual({ kind: "volume", level: 45, on: true });
    hardware.volumeDown();
    expect(osd.osdContent()).toEqual({ kind: "volume", level: 40, on: true });
  });

  test("show muted as off", async () => {
    const { hardware, osd } = await loadAtLevel(0.3);
    hardware.volumeMuteToggle();
    expect(osd.osdContent()).toEqual({ kind: "volume", level: 30, on: false });
  });

  test("change the default device when the focused window makes no sound, so the keys always do something", async () => {
    const { hardware, osd } = await loadAtLevel(0.4);
    hardware.focusedVolumeUp();
    expect(osd.osdContent()).toEqual({ kind: "volume", level: 45, on: true });
  });

  test("toggle the microphone and show only whether it is muted", async () => {
    const { hardware, osd } = await loadHardware({
      "wpctl get-volume @DEFAULT_AUDIO_SOURCE@": "Volume: 1.00 [MUTED]",
    });
    await hardware.micMuteToggle();
    expect(osd.osdContent()).toEqual({ kind: "mic", on: false });
  });
});

describe("brightness keys", () => {
  test("step perceptually and never reach full black, reading the new level from the same call", async () => {
    const { hardware, osd, commands } = await loadHardware({
      "brightnessctl -m -e4 -n2 set 5%+":
        "intel_backlight,backlight,600,62%,960",
    });
    await hardware.brightnessUp();
    expect(commands()).toEqual([
      ["brightnessctl", "-m", "-e4", "-n2", "set", "5%+"],
    ]);
    expect(osd.osdContent()).toEqual({ kind: "brightness", level: 62 });
  });
});

describe("radio keys", () => {
  test("F8 makes Bluetooth agree with Wi-Fi's new state, like the old rfkill toggle", async () => {
    const { hardware, nm, bluetooth } = await loadHardware();
    bluetooth.powered = false;

    hardware.radioToggle();

    expect(nm.wireless_enabled).toBe(false);
    expect(bluetooth.powered).toBe(false);
    expect(bluetooth.toggles).toBe(0);
  });

  test("F8 turns both radios back on together", async () => {
    const { hardware, nm, bluetooth, osd } = await loadHardware();
    nm.wireless_enabled = false;
    bluetooth.powered = false;

    hardware.radioToggle();

    expect([nm.wireless_enabled, bluetooth.powered]).toEqual([true, true]);
    expect(osd.osdContent()).toEqual({ kind: "radio", on: true });
  });

  test("the Bluetooth key toggles Bluetooth alone", async () => {
    const { hardware, nm, bluetooth, osd } = await loadHardware();
    hardware.bluetoothToggle();
    expect([nm.wireless_enabled, bluetooth.powered]).toEqual([true, false]);
    expect(osd.osdContent()).toEqual({ kind: "bluetooth", on: false });
  });
});
