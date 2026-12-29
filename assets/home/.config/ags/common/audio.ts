import AstalWp from "gi://AstalWp";
import GLib from "gi://GLib?version=2.0";

const VOLUME_STEP = 0.05;
const OWN_CHANGE_ECHO_MS = 500;
const FOLLOW_THE_DEFAULT_DEVICE = -1;

export type Sound = { level: number; muted: boolean };
export type Direction = 1 | -1;

export const audio = AstalWp.get_default().audio;

export function steppedLevel(level: number, direction: Direction): number {
  const next = Math.max(0, Math.min(1, level + direction * VOLUME_STEP));
  return Math.round(next * 100) / 100;
}

export function soundOf(node: AstalWp.Node): Sound {
  return { level: Math.min(1, node.volume), muted: node.mute };
}

const justAsked = new Map<number, Sound>();
let echoTimer = 0;

function latestSoundOf(node: AstalWp.Node): Sound {
  return justAsked.get(node.id) ?? soundOf(node);
}

function forgetOnceEchoed(): void {
  if (echoTimer !== 0) GLib.source_remove(echoTimer);
  echoTimer = GLib.timeout_add(
    GLib.PRIORITY_DEFAULT,
    OWN_CHANGE_ECHO_MS,
    () => {
      echoTimer = 0;
      justAsked.clear();
      return GLib.SOURCE_REMOVE;
    },
  );
}

export function stepVolumeOf(
  nodes: AstalWp.Node[],
  direction: Direction,
): Sound | null {
  if (nodes.length === 0) return null;
  const { level, muted } = latestSoundOf(nodes[0]);
  const next = { level: steppedLevel(level, direction), muted };
  for (const node of nodes) {
    node.set_volume(next.level);
    node.set_mute(muted);
    justAsked.set(node.id, next);
  }
  forgetOnceEchoed();
  return next;
}

export function toggleMuteOf(nodes: AstalWp.Node[]): Sound | null {
  if (nodes.length === 0) return null;
  const { level, muted } = latestSoundOf(nodes[0]);
  for (const node of nodes) {
    node.set_mute(!muted);
    justAsked.set(node.id, { ...latestSoundOf(node), muted: !muted });
  }
  forgetOnceEchoed();
  return { level, muted: !muted };
}

export function makeGlobalDevice(speaker: AstalWp.Endpoint): void {
  speaker.set_is_default(true);
  for (const stream of audio.streams ?? []) {
    stream.set_target_serial(FOLLOW_THE_DEFAULT_DEVICE);
  }
}
