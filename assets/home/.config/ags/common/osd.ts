import { createComputed, createState } from "ags";
import GLib from "gi://GLib?version=2.0";

const HIDE_MS = 1500;
const FADER_TRACK_PX = 64;
export const OSD_WIDTH_PX = 120;
export const OSD_HEIGHT_PX = 58;

export type OsdKind = "volume" | "brightness" | "mic" | "bluetooth" | "radio";

export interface OsdContent {
  kind: OsdKind;
  level?: number;
  on?: boolean;
}

const [transient, setTransient] = createState(false);
const [content, setContent] = createState<OsdContent | null>(null);

let timerId = 0;

export function showOsd(next: OsdContent): void {
  setContent(next);
  setTransient(true);
  if (timerId !== 0) GLib.source_remove(timerId);
  timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, HIDE_MS, () => {
    setTransient(false);
    timerId = 0;
    return GLib.SOURCE_REMOVE;
  });
}

export const osdOpen = createComputed(() => transient());
export { content as osdContent };

export function osdIconFor(c: OsdContent): string {
  switch (c.kind) {
    case "volume":
      return c.on === false ? "volume-x" : "volume-2";
    case "brightness":
      return "sun";
    case "mic":
      return c.on ? "mic" : "mic-off";
    case "bluetooth":
      return c.on ? "bluetooth" : "bluetooth-off";
    case "radio":
      return c.on ? "radio-tower" : "plane";
    default:
      return "circle";
  }
}

export function isFader(kind: OsdKind): boolean {
  return kind === "volume" || kind === "brightness";
}

export function faderFillPx(level: number | undefined): number {
  const clamped = Math.max(0, Math.min(100, level ?? 0));
  return Math.round((clamped / 100) * FADER_TRACK_PX);
}
