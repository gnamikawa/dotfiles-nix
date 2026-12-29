import { createComputed, createExternal, createState } from "ags";
import Gio from "gi://Gio?version=2.0";
import GLib from "gi://GLib?version=2.0";
import AstalHyprland from "gi://AstalHyprland";
import AstalWp from "gi://AstalWp";

import {
  audio,
  type Direction,
  makeGlobalDevice,
  type Sound,
  soundOf,
  stepVolumeOf,
  toggleMuteOf,
} from "./audio";
import {
  createEventCoordinator,
  subscribeWindowEvents,
} from "./event-coordinator";
import { spawnPwDump } from "./pw-dump";

const TITLE_SETTLE_MS = 150;
const GEOMETRY_POLL_MS = 32;

function scheduleOnce(delayMs: number, callback: () => void): number {
  return GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
    callback();
    return GLib.SOURCE_REMOVE;
  });
}

function createWindowEventCoordinator(run: () => void | Promise<void>) {
  return createEventCoordinator({
    delayMs: TITLE_SETTLE_MS,
    run,
    schedule: scheduleOnce,
    cancel: (id) => GLib.source_remove(id),
  });
}

const [state, set] = createState(false);
export const windowContextOpen = state;
export const setWindowContextOpen = set;

export type AudioScope = "window" | "global";
const [scope, setScope] = createState<AudioScope>("window");
export const audioScope = scope;
export const setAudioScope = setScope;

const [cursor, setCursor] = createState(0);
export const cursorIndex = cursor;
export const setCursorIndex = setCursor;
export const nudgeCursor = (delta: number) => setCursor((v) => v + delta);

const hyprland = AstalHyprland.get_default();
const windowEvents = {
  subscribeFocusedClient: (callback: () => void) => {
    const id = hyprland.connect("notify::focused-client", callback);
    return () => hyprland.disconnect(id);
  },
  subscribeEvent: (callback: (name: string) => void) => {
    const id = hyprland.connect("event", (_h, name: string) => callback(name));
    return () => hyprland.disconnect(id);
  },
};

export const focusPulse = createExternal(0, (set) => {
  let tick = 0;
  const bump = () => set(++tick);
  const pulses = createWindowEventCoordinator(bump);
  const disconnectWindowEvents = subscribeWindowEvents(windowEvents, pulses);
  return () => {
    disconnectWindowEvents();
    pulses.dispose();
  };
});

function createStreamPulse(signals: string[]) {
  return createExternal(0, (set) => {
    let tick = 0;
    const bump = () => set(++tick);
    const perStream = new Map<AstalWp.Stream, number[]>();

    function subscribe(stream: AstalWp.Stream) {
      if (perStream.has(stream)) return;
      perStream.set(
        stream,
        signals.map((signal) => stream.connect(signal, bump)),
      );
    }
    function unsubscribe(stream: AstalWp.Stream) {
      const ids = perStream.get(stream);
      if (!ids) return;
      for (const id of ids) stream.disconnect(id);
      perStream.delete(stream);
    }
    function reconcileWithLiveStreams() {
      const live = new Set(audio.streams ?? []);
      for (const s of perStream.keys()) if (!live.has(s)) unsubscribe(s);
      for (const s of live) subscribe(s);
      bump();
    }

    reconcileWithLiveStreams();
    const h1 = audio.connect("stream-added", reconcileWithLiveStreams);
    const h2 = audio.connect("stream-removed", reconcileWithLiveStreams);
    return () => {
      audio.disconnect(h1);
      audio.disconnect(h2);
      for (const s of [...perStream.keys()]) unsubscribe(s);
    };
  });
}

const streamPulse = createStreamPulse([
  "notify::state",
  "notify::target-endpoint",
]);
const streamSoundPulse = createStreamPulse(["notify::volume", "notify::mute"]);

export type Geom = {
  pid: number;
  x: number;
  y: number;
  w: number;
  h: number;
  monX: number;
  monY: number;
  monW: number;
  monH: number;
  connector: string | null;
};

type MonitorShape = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
};

export function parseActiveWindow(
  text: string,
  monitors: MonitorShape[],
): Geom | null | undefined {
  let win: Record<string, unknown>;
  try {
    win = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!win || !Array.isArray(win.at) || !Array.isArray(win.size)) return null;
  const monitor = monitors.find((m) => m.id === win.monitor);
  if (!monitor) return null;
  const [x, y] = win.at as [number, number];
  const [w, h] = win.size as [number, number];
  return {
    pid: (win.pid as number) || 0,
    x,
    y,
    w,
    h,
    monX: monitor.x,
    monY: monitor.y,
    monW: monitor.width,
    monH: monitor.height,
    connector: monitor.name,
  };
}

export const liveGeom = createExternal<Geom | null>(null, (mut) => {
  let source: number | null = null;
  let disposed = false;
  let inFlight = false;

  function fetchActiveWindowOnce() {
    if (disposed || inFlight) return;
    inFlight = true;
    const proc = Gio.Subprocess.new(
      ["hyprctl", "-j", "activewindow"],
      Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE,
    );
    proc.communicate_utf8_async(null, null, (subproc, res) => {
      inFlight = false;
      if (disposed) return;
      let text = "";
      try {
        text = subproc!.communicate_utf8_finish(res)[1] ?? "";
      } catch {
        return;
      }
      const geometry = parseActiveWindow(text, hyprland.get_monitors());
      if (geometry !== undefined) mut(geometry);
    });
  }

  function pollOnlyWhileOpen() {
    const shouldRun = !disposed && windowContextOpen.peek();
    if (shouldRun && source == null) {
      fetchActiveWindowOnce();
      source = GLib.timeout_add(GLib.PRIORITY_DEFAULT, GEOMETRY_POLL_MS, () => {
        if (disposed) return GLib.SOURCE_REMOVE;
        fetchActiveWindowOnce();
        return GLib.SOURCE_CONTINUE;
      });
    } else if (!shouldRun && source != null) {
      GLib.source_remove(source);
      source = null;
      mut(null);
    }
  }

  const unsub = windowContextOpen.subscribe(pollOnlyWhileOpen);
  pollOnlyWhileOpen();

  return () => {
    disposed = true;
    unsub();
    if (source != null) {
      GLib.source_remove(source);
      source = null;
    }
  };
});

const MENU_WIDTH_HINT = 340;
const MENU_HEIGHT_HINT = 240;
const GAP = 8;

export type WindowContextPlacement = {
  connector: string | null;
  marginLeft: number;
  marginTop: number;
};

export function computePlacement(g: Geom | null): WindowContextPlacement {
  if (!g) return { connector: null, marginLeft: 0, marginTop: 0 };
  const localX = g.x - g.monX;
  const localY = g.y - g.monY;
  const rightEdge = localX + g.w;
  const leftGap = localX;
  const rightGap = g.monW - rightEdge;

  let marginLeft: number;
  if (rightGap >= MENU_WIDTH_HINT + GAP) {
    marginLeft = rightEdge + GAP;
  } else if (leftGap >= MENU_WIDTH_HINT + GAP) {
    marginLeft = localX - MENU_WIDTH_HINT - GAP;
  } else {
    marginLeft = localX + GAP;
  }

  const marginTop = Math.max(0, Math.min(localY, g.monH - MENU_HEIGHT_HINT));
  return { connector: g.connector, marginLeft, marginTop };
}

export function computeGlobalPlacement(
  connector: string | null,
  monitorWidth: number,
  marginTop: number,
): WindowContextPlacement {
  const marginLeft = Math.round((monitorWidth - MENU_WIDTH_HINT) / 2);
  return { connector, marginLeft, marginTop };
}

export type StreamInfo = { pid: number; mediaName: string; playing: boolean };

type StreamShape = { id: number; state: number };

type WindowShape = { pid: number; title: string; class: string };

function withoutUnreadCount(name: string): string {
  return name.replace(/^\(\d+\) /, "");
}

function titleNamesTheVisibleTab(window: WindowShape): boolean {
  return window.class === "firefox" && window.title !== "Picture-in-Picture";
}

export function matchStreamsToWindow<S extends StreamShape>(
  streams: S[],
  info: Map<number, StreamInfo>,
  focused: WindowShape | null,
): S[] {
  const pid = focused?.pid ?? 0;
  if (pid <= 0) return [];
  const title = focused?.title ?? "";
  const pidStreams = streams.filter(
    (s) => info.get(s.id)?.pid === pid && s.state !== AstalWp.NodeState.ERROR,
  );
  const byTitle = pidStreams.filter((s) => {
    const name = withoutUnreadCount(info.get(s.id)?.mediaName ?? "");
    return name.length > 0 && title.includes(name);
  });
  if (byTitle.length > 0) return byTitle;
  if (pidStreams.length === 1) return pidStreams;
  if (!focused || titleNamesTheVisibleTab(focused)) return [];
  return pidStreams.filter((s) => info.get(s.id)?.playing);
}

export function focusedMatchingStreams(): AstalWp.Stream[] {
  return matchStreamsToWindow(
    audio.streams ?? [],
    audioStreamIndex.peek(),
    hyprland.get_focused_client(),
  );
}

export function wrapCursor(raw: number, length: number): number {
  if (length <= 0) return -1;
  return ((raw % length) + length) % length;
}

export function routeToSpeaker(
  speaker: AstalWp.Endpoint,
  target: AudioScope,
): void {
  if (target === "global") {
    makeGlobalDevice(speaker);
  } else {
    for (const stream of focusedMatchingStreams()) {
      stream.set_target_endpoint(speaker);
    }
  }
  set(false);
}

export function activateCursor(target: AudioScope): void {
  const speakerList = audio.speakers ?? [];
  const sp = speakerList[wrapCursor(cursor.peek(), speakerList.length)];
  if (sp) routeToSpeaker(sp, target);
}

export function stepWindowVolume(direction: Direction): void {
  stepVolumeOf(focusedMatchingStreams(), direction);
}

export function toggleWindowMute(): void {
  toggleMuteOf(focusedMatchingStreams());
}

export function parsePwDumpStreams(
  text: string,
): Map<number, StreamInfo> | undefined {
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!Array.isArray(list)) return undefined;
  type PwObject = {
    id?: unknown;
    info?: { state?: unknown; props?: Record<string, unknown> };
  };
  const objects = list as (PwObject | null)[];
  const processIds = new Map(
    objects.map((obj) => [
      Number(obj?.id),
      obj?.info?.props?.["application.process.id"],
    ]),
  );
  const map = new Map<number, StreamInfo>();
  for (const obj of objects) {
    const props = obj?.info?.props;
    if (!props) continue;
    if (props["media.class"] !== "Stream/Output/Audio") continue;
    const pid = Number(
      props["application.process.id"] ??
        processIds.get(Number(props["client.id"])),
    );
    if (!Number.isFinite(pid) || pid <= 0) continue;
    const streamId = Number(obj?.id);
    if (!Number.isFinite(streamId)) continue;
    map.set(streamId, {
      pid,
      mediaName: String(props["media.name"] ?? ""),
      playing: obj?.info?.state === "running",
    });
  }
  return map;
}

export const audioStreamIndex = createExternal(
  new Map<number, StreamInfo>(),
  (mut) => {
    let disposed = false;
    function refreshFromPwDump(): Promise<void> {
      return new Promise((resolve) => {
        let proc: Gio.Subprocess;
        try {
          proc = spawnPwDump(
            new Gio.SubprocessLauncher({
              flags:
                Gio.SubprocessFlags.STDOUT_PIPE |
                Gio.SubprocessFlags.STDERR_SILENCE,
            }),
          );
        } catch {
          resolve();
          return;
        }
        proc.communicate_utf8_async(null, null, (subproc, res) => {
          try {
            if (disposed) return;
            const index = parsePwDumpStreams(
              subproc!.communicate_utf8_finish(res)[1] ?? "[]",
            );
            if (index) mut(index);
          } catch {
            return;
          } finally {
            resolve();
          }
        });
      });
    }
    const refreshes = createWindowEventCoordinator(refreshFromPwDump);
    refreshes.requestImmediate();
    const streamAddedId = audio.connect("stream-added", () =>
      refreshes.requestImmediate(),
    );
    const streamRemovedId = audio.connect("stream-removed", () =>
      refreshes.requestImmediate(),
    );
    const disconnectWindowEvents = subscribeWindowEvents(
      windowEvents,
      refreshes,
    );
    const stopRefreshingOnOpen = windowContextOpen.subscribe(() => {
      if (windowContextOpen.peek()) refreshes.requestImmediate();
    });
    return () => {
      disposed = true;
      stopRefreshingOnOpen();
      audio.disconnect(streamAddedId);
      audio.disconnect(streamRemovedId);
      disconnectWindowEvents();
      refreshes.dispose();
    };
  },
);

export const focusedStreams = createComputed(() => {
  focusPulse();
  streamPulse();
  return matchStreamsToWindow(
    audio.streams ?? [],
    audioStreamIndex(),
    hyprland.get_focused_client(),
  );
});

export const focusedSound = createComputed((): Sound | null => {
  streamSoundPulse();
  const [first] = focusedStreams();
  return first ? soundOf(first) : null;
});
