import { createComputed, createState } from "ags";
import GLib from "gi://GLib?version=2.0";

const HIDE_MS = 1500;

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
