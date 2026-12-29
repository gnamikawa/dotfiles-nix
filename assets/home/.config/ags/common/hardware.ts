import Gio from "gi://Gio?version=2.0";
import NM from "gi://NM";
import AstalBluetooth from "gi://AstalBluetooth";
import type { Sound } from "./audio";
import { showOsd } from "./osd";
import {
  stepDeviceVolume,
  stepWindowVolume,
  toggleDeviceMute,
  toggleWindowMute,
} from "./window-context";

const nmClient = NM.Client.new(null);
const bluetooth = AstalBluetooth.get_default();

function runWithoutShell(argv: string[]): Promise<string> {
  return new Promise((resolve) => {
    let proc: Gio.Subprocess;
    try {
      proc = Gio.Subprocess.new(
        argv,
        Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE,
      );
    } catch (err) {
      console.error(`${argv.join(" ")}: ${err}`);
      resolve("");
      return;
    }
    proc.communicate_utf8_async(null, null, (self, res) => {
      try {
        const [, stdout] = self!.communicate_utf8_finish(res);
        resolve((stdout ?? "").trim());
      } catch (err) {
        console.error(`${argv.join(" ")}: ${err}`);
        resolve("");
      }
    });
  });
}

function showVolumeOsd({ level, muted }: Sound): void {
  showOsd({ kind: "volume", level: Math.round(level * 100), on: !muted });
}

export function volumeUp(): void {
  showVolumeOsd(stepDeviceVolume(1));
}

export function volumeDown(): void {
  showVolumeOsd(stepDeviceVolume(-1));
}

export function volumeMuteToggle(): void {
  showVolumeOsd(toggleDeviceMute());
}

export function focusedVolumeUp(): void {
  showVolumeOsd(stepWindowVolume(1) ?? stepDeviceVolume(1));
}

export function focusedVolumeDown(): void {
  showVolumeOsd(stepWindowVolume(-1) ?? stepDeviceVolume(-1));
}

export function focusedVolumeMuteToggle(): void {
  showVolumeOsd(toggleWindowMute() ?? toggleDeviceMute());
}

export async function micMuteToggle(): Promise<void> {
  await runWithoutShell([
    "wpctl",
    "set-mute",
    "@DEFAULT_AUDIO_SOURCE@",
    "toggle",
  ]);
  const line = await runWithoutShell([
    "wpctl",
    "get-volume",
    "@DEFAULT_AUDIO_SOURCE@",
  ]);
  showOsd({ kind: "mic", on: !line.includes("MUTED") });
}

async function adjustBrightness(step: string): Promise<void> {
  const line = await runWithoutShell([
    "brightnessctl",
    "-m",
    "-e4",
    "-n2",
    "set",
    step,
  ]);
  const percentField = line.split(",")[3] ?? "0%";
  const level = parseInt(percentField, 10) || 0;
  showOsd({ kind: "brightness", level });
}

export function brightnessDown(): Promise<void> {
  return adjustBrightness("5%-");
}

export function brightnessUp(): Promise<void> {
  return adjustBrightness("5%+");
}

export function radioToggle(): void {
  const next = !nmClient.wireless_enabled;
  nmClient.wireless_enabled = next;
  if (bluetooth.get_is_powered() !== next) bluetooth.toggle();
  showOsd({ kind: "radio", on: next });
}

export function bluetoothToggle(): void {
  const next = !bluetooth.get_is_powered();
  bluetooth.toggle();
  showOsd({ kind: "bluetooth", on: next });
}
