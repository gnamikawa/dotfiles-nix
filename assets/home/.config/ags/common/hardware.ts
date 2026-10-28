import Gio from "gi://Gio?version=2.0";
import NM from "gi://NM";
import AstalBluetooth from "gi://AstalBluetooth";
import { showOsd } from "./osd";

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

function parseWpctlVolume(line: string): { level: number; on: boolean } {
  const match = line.match(/([\d.]+)/);
  const level = match ? Math.round(parseFloat(match[1]) * 100) : 0;
  return { level, on: !line.includes("MUTED") };
}

async function showVolumeOsd(endpoint: string): Promise<void> {
  const { level, on } = parseWpctlVolume(
    await runWithoutShell(["wpctl", "get-volume", endpoint]),
  );
  showOsd({ kind: "volume", level, on });
}

export async function volumeUp(): Promise<void> {
  await runWithoutShell([
    "wpctl",
    "set-volume",
    "--limit",
    "1.0",
    "@DEFAULT_AUDIO_SINK@",
    "5%+",
  ]);
  await showVolumeOsd("@DEFAULT_AUDIO_SINK@");
}

export async function volumeDown(): Promise<void> {
  await runWithoutShell(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", "5%-"]);
  await showVolumeOsd("@DEFAULT_AUDIO_SINK@");
}

export async function volumeMuteToggle(): Promise<void> {
  await runWithoutShell([
    "wpctl",
    "set-mute",
    "@DEFAULT_AUDIO_SINK@",
    "toggle",
  ]);
  await showVolumeOsd("@DEFAULT_AUDIO_SINK@");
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
