import { createState } from "ags";
import AstalWp from "gi://AstalWp";
import GLib from "gi://GLib?version=2.0";

const VOLUME_STEP = 0.05;
const LEVEL_TOLERANCE = 0.005;
const OWN_CHANGE_ECHO_MS = 500;
const FOLLOW_THE_DEFAULT_DEVICE = -1;

export type Sound = { level: number; muted: boolean };
export type Direction = 1 | -1;

const wireplumber = AstalWp.get_default();
export const audio = wireplumber.audio;
const defaultSpeaker = audio.defaultSpeaker;

const [shared, setShared] = createState<Sound | null>(null);
export const sharedSound = shared;

export function steppedLevel(level: number, direction: Direction): number {
  const next = Math.max(0, Math.min(1, level + direction * VOLUME_STEP));
  return Math.round(next * 100) / 100;
}

export function soundOf(node: AstalWp.Node): Sound {
  return { level: Math.min(1, node.volume), muted: node.mute };
}

function applySound(nodes: AstalWp.Node[], { level, muted }: Sound): void {
  for (const node of nodes) {
    node.set_volume(level);
    node.set_mute(muted);
  }
}

let echoTimer = 0;

function ignoreEchoesOfOwnChange(): void {
  if (echoTimer !== 0) GLib.source_remove(echoTimer);
  echoTimer = GLib.timeout_add(
    GLib.PRIORITY_DEFAULT,
    OWN_CHANGE_ECHO_MS,
    () => {
      echoTimer = 0;
      followDefaultSpeaker();
      return GLib.SOURCE_REMOVE;
    },
  );
}

function share(sound: Sound, speakers: AstalWp.Endpoint[]): void {
  ignoreEchoesOfOwnChange();
  setShared(sound);
  applySound(speakers, sound);
}

function defaultSpeakerIsAssigned(): boolean {
  return (audio.speakers ?? []).some((s) => s.id === defaultSpeaker.id);
}

function followDefaultSpeaker(): void {
  const current = shared.peek();
  if (!current || echoTimer !== 0 || !defaultSpeakerIsAssigned()) return;
  const sound = soundOf(defaultSpeaker);
  const unchanged =
    Math.abs(sound.level - current.level) <= LEVEL_TOLERANCE &&
    sound.muted === current.muted;
  if (unchanged) return;
  share(
    sound,
    (audio.speakers ?? []).filter((s) => s.id !== defaultSpeaker.id),
  );
}

function adoptQuietestSpeaker(): void {
  const speakers = audio.speakers ?? [];
  if (speakers.length === 0) return;
  const audibleLevels = speakers.map((s) => s.volume).filter((v) => v > 0);
  const level = Math.min(1, ...audibleLevels);
  const muted = defaultSpeakerIsAssigned() && defaultSpeaker.mute;
  share({ level, muted }, speakers);
}

function bringIntoLine(speakers: AstalWp.Endpoint[]): void {
  const current = shared.peek();
  if (current) share(current, speakers);
}

wireplumber.connect("ready", adoptQuietestSpeaker);
audio.connect("speaker-added", (_audio, speaker: AstalWp.Endpoint) =>
  bringIntoLine([speaker]),
);
defaultSpeaker.connect("notify::id", () => bringIntoLine(audio.speakers ?? []));
defaultSpeaker.connect("notify::volume", followDefaultSpeaker);
defaultSpeaker.connect("notify::mute", followDefaultSpeaker);

function changeGlobalSound(change: (sound: Sound) => Sound): Sound {
  const next = change(shared.peek() ?? soundOf(defaultSpeaker));
  share(next, audio.speakers ?? []);
  return next;
}

export function stepGlobalVolume(direction: Direction): Sound {
  return changeGlobalSound(({ level, muted }) => ({
    level: steppedLevel(level, direction),
    muted,
  }));
}

export function toggleGlobalMute(): Sound {
  return changeGlobalSound(({ level, muted }) => ({ level, muted: !muted }));
}

export function stepVolumeOf(
  nodes: AstalWp.Node[],
  direction: Direction,
): Sound | null {
  if (nodes.length === 0) return null;
  const { level, muted } = soundOf(nodes[0]);
  const next = { level: steppedLevel(level, direction), muted };
  applySound(nodes, next);
  return next;
}

export function toggleMuteOf(nodes: AstalWp.Node[]): Sound | null {
  if (nodes.length === 0) return null;
  const { level, muted } = soundOf(nodes[0]);
  for (const node of nodes) node.set_mute(!muted);
  return { level, muted: !muted };
}

export function makeGlobalDevice(speaker: AstalWp.Endpoint): void {
  speaker.set_is_default(true);
  for (const stream of audio.streams ?? []) {
    stream.set_target_serial(FOLLOW_THE_DEFAULT_DEVICE);
  }
}
