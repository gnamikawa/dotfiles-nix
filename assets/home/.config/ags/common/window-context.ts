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
import {
  isPip,
  type NamedWindow,
  PIP_TITLE,
  SOUND_TAG,
  withoutUnreadCount,
} from "./window-label";

const TITLE_SETTLE_MS = 150;
const ONE_FRAME_AT_144HZ_MS = 7;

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

const [selectedDeviceId, setSelectedDeviceId] = createState<number | null>(
  null,
);

export function showAudioCard(target: AudioScope): void {
  setSelectedDeviceId(null);
  setScope(target);
  set(true);
}

export function hideAudioCard(): void {
  set(false);
  setScope("window");
}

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

hyprland.connect("notify::focused-client", () => {
  if (scope.peek() === "window") setSelectedDeviceId(null);
});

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

type NodeKind = "stream" | "speaker";

function createNodePulse(kind: NodeKind, signals: string[]) {
  const liveNodes = (): AstalWp.Node[] =>
    (kind === "stream" ? audio.streams : audio.speakers) ?? [];

  return createExternal(0, (set) => {
    let tick = 0;
    const bump = () => set(++tick);
    const perNode = new Map<AstalWp.Node, number[]>();

    function subscribe(node: AstalWp.Node) {
      if (perNode.has(node)) return;
      perNode.set(
        node,
        signals.map((signal) => node.connect(signal, bump)),
      );
    }
    function unsubscribe(node: AstalWp.Node) {
      const ids = perNode.get(node);
      if (!ids) return;
      for (const id of ids) node.disconnect(id);
      perNode.delete(node);
    }
    function reconcileWithLiveNodes() {
      const live = new Set(liveNodes());
      for (const n of perNode.keys()) if (!live.has(n)) unsubscribe(n);
      for (const n of live) subscribe(n);
      bump();
    }

    reconcileWithLiveNodes();
    const h1 = audio.connect(`${kind}-added`, reconcileWithLiveNodes);
    const h2 = audio.connect(`${kind}-removed`, reconcileWithLiveNodes);
    return () => {
      audio.disconnect(h1);
      audio.disconnect(h2);
      for (const n of [...perNode.keys()]) unsubscribe(n);
    };
  });
}

const streamPulse = createNodePulse("stream", [
  "notify::state",
  "notify::target-endpoint",
]);
const streamSoundPulse = createNodePulse("stream", [
  "notify::volume",
  "notify::mute",
]);
const deviceSoundPulse = createNodePulse("speaker", [
  "notify::volume",
  "notify::mute",
]);
const defaultDevicePulse = createExternal(0, (set) => {
  let tick = 0;
  const id = audio.defaultSpeaker.connect("notify::id", () => set(++tick));
  return () => audio.defaultSpeaker.disconnect(id);
});

export type Geom = {
  address: string;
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

function withoutHexPrefix(address: string): string {
  return address.replace(/^0x/, "");
}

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
    address: withoutHexPrefix(String(win.address ?? "")),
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
    hyprland.message_async("j/activewindow", (_h, result) => {
      inFlight = false;
      if (disposed || !windowContextOpen.peek()) return;
      const geometry = parseActiveWindow(
        hyprland.message_finish(result),
        hyprland.get_monitors(),
      );
      if (geometry !== undefined) mut(geometry);
    });
  }

  function pollOnlyWhileOpen() {
    const shouldRun = !disposed && windowContextOpen.peek();
    if (shouldRun && source == null) {
      fetchActiveWindowOnce();
      source = GLib.timeout_add(
        GLib.PRIORITY_DEFAULT,
        ONE_FRAME_AT_144HZ_MS,
        () => {
          if (disposed) return GLib.SOURCE_REMOVE;
          fetchActiveWindowOnce();
          return GLib.SOURCE_CONTINUE;
        },
      );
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

export const geometryIsOfFocusedWindow = createComputed(() => {
  focusPulse();
  const measured = liveGeom()?.address;
  const focused = hyprland.get_focused_client()?.address;
  return !!measured && !!focused && measured === withoutHexPrefix(focused);
});

const GAP = 8;

export type CardSize = { w: number; h: number };

export type WindowContextPlacement = {
  connector: string | null;
  screenEdge: "left" | "right";
  marginFromEdge: number;
  marginTop: number;
};

export function computePlacement(
  g: Geom | null,
  card: CardSize,
): WindowContextPlacement {
  if (!g) {
    return {
      connector: null,
      screenEdge: "left",
      marginFromEdge: 0,
      marginTop: 0,
    };
  }
  const left = g.x - g.monX;
  const top = g.y - g.monY;
  const right = left + g.w;
  const bottom = top + g.h;
  const visibleLeft = Math.max(0, left);
  const visibleTop = Math.max(0, top);
  const visibleWidth = Math.min(g.monW, right) - visibleLeft;
  const visibleHeight = Math.min(g.monH, bottom) - visibleTop;
  const roomyWidth = card.w + 2 * GAP;
  const roomyHeight = card.h + 2 * GAP;

  const onScreenX = (x: number) => Math.max(0, Math.min(x, g.monW - card.w));
  const onScreenY = (y: number) => Math.max(0, Math.min(y, g.monH - card.h));
  const from = (
    screenEdge: "left" | "right",
    marginFromEdge: number,
    y: number,
  ) => ({
    connector: g.connector,
    screenEdge,
    marginFromEdge,
    marginTop: onScreenY(y),
  });

  if (visibleWidth >= roomyWidth && visibleHeight >= roomyHeight) {
    return from(
      "left",
      visibleLeft + visibleWidth - GAP - card.w,
      visibleTop + visibleHeight - GAP - card.h,
    );
  }
  if (g.monW - right >= roomyWidth) return from("left", right + GAP, top);
  if (left >= roomyWidth) return from("right", g.monW - left + GAP, top);
  if (g.monH - bottom >= roomyHeight) {
    return from("left", onScreenX(left), bottom + GAP);
  }
  if (top >= roomyHeight) {
    return from("left", onScreenX(left), top - GAP - card.h);
  }
  return from("left", onScreenX(left + GAP), top + GAP);
}

export type ScreenArea = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export function clearOf(
  area: ScreenArea,
  side: "above" | "below",
  placement: WindowContextPlacement,
  g: Geom | null,
  card: CardSize,
): WindowContextPlacement {
  if (!g) return placement;
  const left =
    placement.screenEdge === "left"
      ? placement.marginFromEdge
      : g.monW - placement.marginFromEdge - card.w;
  const overlaps =
    left < area.right + GAP &&
    left + card.w + GAP > area.left &&
    placement.marginTop < area.bottom + GAP &&
    placement.marginTop + card.h + GAP > area.top;
  if (!overlaps) return placement;
  const marginTop =
    side === "below" ? area.bottom + GAP : area.top - GAP - card.h;
  return { ...placement, marginTop };
}

export function offsetFromWindow(
  placement: WindowContextPlacement,
  g: Geom | null,
  card: CardSize,
): { x: number; y: number } {
  if (!g) return { x: 0, y: 0 };
  const left =
    placement.screenEdge === "left"
      ? placement.marginFromEdge
      : g.monW - placement.marginFromEdge - card.w;
  return {
    x: left - (g.x - g.monX),
    y: placement.marginTop - (g.y - g.monY),
  };
}

export function hyprlandKeepsLayersOnWindows(): boolean {
  try {
    const { flags } = JSON.parse(hyprland.message("j/version"));
    return Array.isArray(flags) && flags.includes("layers-follow-windows");
  } catch {
    return false;
  }
}

export type StreamInfo = { pid: number; mediaName: string; playing: boolean };

type StreamShape = { id: number; state: number };

type WindowShape = NamedWindow & { pid: number };

function soundTagIn(name: string): string | null {
  return name.match(SOUND_TAG)?.[0] ?? null;
}

function tabTitleIn(windowTitle: string): string {
  return withoutUnreadCount(
    windowTitle.replace(PIP_TITLE, "").replace(/ — Mozilla Firefox.*$/, ""),
  );
}

export function matchStreamsToWindow<S extends StreamShape>(
  streams: S[],
  info: Map<number, StreamInfo>,
  focused: WindowShape | null,
  siblingTitles: string[] = [],
): S[] {
  if (!focused || focused.pid <= 0) return [];
  const ofProcess = streams.filter(
    (s) =>
      info.get(s.id)?.pid === focused.pid &&
      s.state !== AstalWp.NodeState.ERROR,
  );
  const mediaNameOf = (s: S) => info.get(s.id)?.mediaName ?? "";
  const nameOf = (s: S) => withoutUnreadCount(mediaNameOf(s));
  const playingIn = (pool: S[]) => pool.filter((s) => info.get(s.id)?.playing);
  const playingOrAll = (pool: S[]) => {
    const playing = playingIn(pool);
    return playing.length > 0 ? playing : pool;
  };

  const own = ofProcess.filter((s) => !soundTagIn(mediaNameOf(s)));
  const tag = soundTagIn(focused.title);
  if (tag) {
    const tagged = ofProcess.filter((s) => mediaNameOf(s).includes(tag));
    if (tagged.length > 0) return playingOrAll(tagged);
    const unnamed = playingIn(own);
    return unnamed.length === 1 ? unnamed : [];
  }

  const namedIn = (title: string) => {
    const named = own.filter((s) => nameOf(s) !== "");
    const exact = named.filter((s) => nameOf(s) === tabTitleIn(title));
    return exact.length > 0
      ? exact
      : named.filter((s) => title.includes(nameOf(s)));
  };

  const named = namedIn(focused.title);
  const twin = siblingTitles.some(
    (title) =>
      !PIP_TITLE.test(title) && tabTitleIn(title) === tabTitleIn(focused.title),
  );
  if (named.length > 1 && twin) return [];
  if (named.length > 0) return playingOrAll(named);

  const isTab = focused.class === "firefox" && !isPip(focused);
  if (isTab && (siblingTitles.length > 0 || own.length > 1)) return [];
  if (own.length === 1) return own;
  if (!isPip(focused)) return playingIn(own);

  const playing = playingIn(own);
  if (playing.length === 1) return playing;
  const elsewhere = new Set(siblingTitles.flatMap(namedIn));
  const unclaimed = playing.filter((s) => !elsewhere.has(s));
  return unclaimed.length === 1 ? unclaimed : [];
}

export function focusedMatchingStreams(): AstalWp.Stream[] {
  const focused = hyprland.get_focused_client();
  const siblings = (hyprland.get_clients() ?? []).filter(
    (c) => c.pid === focused?.pid && c.address !== focused?.address,
  );
  return matchStreamsToWindow(
    audio.streams ?? [],
    audioStreamIndex.peek(),
    focused,
    siblings.map((c) => c.title ?? ""),
  );
}

export function wrapCursor(raw: number, length: number): number {
  if (length <= 0) return -1;
  return ((raw % length) + length) % length;
}

function currentDevice(): AstalWp.Endpoint | undefined {
  const speakers = audio.speakers ?? [];
  const windowDevice =
    scope.peek() === "window"
      ? focusedMatchingStreams()[0]?.targetEndpoint
      : null;
  const id = windowDevice?.id ?? audio.defaultSpeaker.id;
  return speakers.find((s) => s.id === id) ?? speakers[0];
}

export function selectedDevice(): AstalWp.Endpoint | undefined {
  const chosen = (audio.speakers ?? []).find(
    (s) => s.id === selectedDeviceId.peek(),
  );
  return chosen ?? currentDevice();
}

export function nudgeCursor(delta: number): void {
  const speakers = audio.speakers ?? [];
  const from = speakers.findIndex((s) => s.id === selectedDevice()?.id);
  const next = speakers[wrapCursor(from + delta, speakers.length)];
  if (next) setSelectedDeviceId(next.id);
}

function deviceTheGlobalKeysChange(): AstalWp.Endpoint {
  const cardShowsDevices = state.peek() && scope.peek() === "global";
  const device = cardShowsDevices
    ? selectedDevice()
    : (audio.speakers ?? []).find((s) => s.id === audio.defaultSpeaker.id);
  return device ?? audio.defaultSpeaker;
}

export function stepDeviceVolume(direction: Direction): Sound {
  const device = deviceTheGlobalKeysChange();
  return stepVolumeOf([device], direction) ?? soundOf(device);
}

export function toggleDeviceMute(): Sound {
  const device = deviceTheGlobalKeysChange();
  return toggleMuteOf([device]) ?? soundOf(device);
}

export function routeToSpeaker(
  speaker: AstalWp.Endpoint,
  target: AudioScope,
): void {
  if (target === "global") {
    makeGlobalDevice(speaker);
    return;
  }
  for (const stream of focusedMatchingStreams()) {
    stream.set_target_endpoint(speaker);
  }
  set(false);
}

export function activateCursor(target: AudioScope): void {
  const device = selectedDevice();
  if (device) routeToSpeaker(device, target);
}

export function stepWindowVolume(direction: Direction): Sound | null {
  return stepVolumeOf(focusedMatchingStreams(), direction);
}

export function toggleWindowMute(): Sound | null {
  return toggleMuteOf(focusedMatchingStreams());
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
    const stopRefreshingOnPlayback = streamPulse.subscribe(() =>
      refreshes.requestImmediate(),
    );
    return () => {
      disposed = true;
      stopRefreshingOnOpen();
      stopRefreshingOnPlayback();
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
  audioStreamIndex();
  return focusedMatchingStreams();
});

export const focusedSound = createComputed((): Sound | null => {
  streamSoundPulse();
  const [first] = focusedStreams();
  return first ? soundOf(first) : null;
});

export const cursoredDevice = createComputed(() => {
  selectedDeviceId();
  scope();
  defaultDevicePulse();
  deviceSoundPulse();
  focusedStreams();
  return selectedDevice() ?? null;
});

export const deviceSounds = createComputed((): Map<number, Sound> => {
  deviceSoundPulse();
  return new Map((audio.speakers ?? []).map((s) => [s.id, soundOf(s)]));
});
