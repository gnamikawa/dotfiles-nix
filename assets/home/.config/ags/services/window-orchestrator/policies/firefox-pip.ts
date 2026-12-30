import AstalHyprland from "gi://AstalHyprland";
import { buildRestoreTail, sendBatch } from "../../../common/hypr-dispatch";
import { loadConfig } from "../config";
import {
  buildCycleBatch,
  buildPlacementBatch,
  computeCycle,
  placementFor,
  type CursorPosition,
  type MonitorSnapshot,
  type PipSnapshot,
  type Placement,
} from "./firefox-pip-placement";

const CLASS_MATCH = "firefox";
const TITLE_MATCH = "Picture-in-Picture";

const hyprland = AstalHyprland.get_default();
const config = loadConfig();

type Named = { initialClass: string; initialTitle: string };

export function isPipClient(client: Named): boolean {
  return (
    client.initialClass === CLASS_MATCH &&
    client.initialTitle.startsWith(TITLE_MATCH)
  );
}

function findMonitorAtOrigin(): AstalHyprland.Monitor | undefined {
  return hyprland.monitors.find((m) => m.x === 0 && m.y === 0);
}

function findSatelliteMonitor(): AstalHyprland.Monitor | undefined {
  const desc = config.monitors?.satellite;
  if (!desc) return undefined;
  return hyprland.monitors.find((m) => m.description === desc);
}

function snapshotClient(client: AstalHyprland.Client): PipSnapshot {
  return {
    address: client.address,
    floating: client.floating,
    monitorId: client.monitor?.id ?? -1,
    workspaceId: client.workspace?.id ?? null,
    x: client.x,
    y: client.y,
    width: client.width,
    height: client.height,
    fullscreen: client.fullscreen !== AstalHyprland.Fullscreen.NONE,
  };
}

type ClientJson = Named & {
  address: string;
  floating: boolean;
  monitor: number;
  workspace: { id: number };
  at: [number, number];
  size: [number, number];
  fullscreen: number;
};

function readLivePips(): PipSnapshot[] {
  let clients: ClientJson[];
  try {
    clients = JSON.parse(hyprland.message("j/clients"));
  } catch {
    return hyprland.clients.filter(isPipClient).map(snapshotClient);
  }
  return clients.filter(isPipClient).map((client) => ({
    address: client.address.replace(/^0x/, ""),
    floating: client.floating,
    monitorId: client.monitor,
    workspaceId: client.workspace.id,
    x: client.at[0],
    y: client.at[1],
    width: client.size[0],
    height: client.size[1],
    fullscreen: client.fullscreen !== 0,
  }));
}

function snapshotMonitor(monitor: AstalHyprland.Monitor): MonitorSnapshot {
  return {
    id: monitor.id,
    x: monitor.x,
    y: monitor.y,
    width: monitor.width,
    height: monitor.height,
    activeWorkspaceId: monitor.activeWorkspace.id,
  };
}

function snapshotCursor(): CursorPosition | null {
  const pos = hyprland.cursor_position;
  if (!pos) return null;
  return { x: pos.x, y: pos.y };
}

let newPipsGoToTheSatellite = false;

export function sendNewPipsToTheSatellite(on: boolean): void {
  newPipsGoToTheSatellite = on;
}

export function sendEveryPipToTheSatellite(): void {
  const satellite = findSatelliteMonitor();
  if (!satellite) return;
  const monitor = snapshotMonitor(satellite);
  const moves = readLivePips()
    .filter((pip) => pip.floating || pip.monitorId !== monitor.id)
    .flatMap((pip) => buildPlacementBatch(pip, { kind: "tiled", monitor }));
  if (moves.length === 0) return;
  const focused = hyprland.get_focused_client()?.address ?? null;
  sendBatch([...moves, ...buildRestoreTail(focused, snapshotCursor())]);
}

function otherPipsOnPrimary(excludeAddress: string, primaryId: number): number {
  return hyprland.clients.filter(
    (c) =>
      isPipClient(c) &&
      c.address !== excludeAddress &&
      c.monitor?.id === primaryId,
  ).length;
}

export function handle(client: AstalHyprland.Client): void {
  if (!isPipClient(client)) return;

  const primary = findMonitorAtOrigin();
  if (!primary) {
    console.error("window-orchestrator: no primary monitor for PiP");
    return;
  }

  const primarySnap = snapshotMonitor(primary);
  const satellite = findSatelliteMonitor();
  const satelliteSnap = satellite ? snapshotMonitor(satellite) : null;
  const placement: Placement =
    newPipsGoToTheSatellite && satelliteSnap
      ? { kind: "tiled", monitor: satelliteSnap }
      : placementFor(
          primarySnap,
          otherPipsOnPrimary(client.address, primary.id),
          satelliteSnap,
        );

  sendBatch(buildPlacementBatch(snapshotClient(client), placement));
}

export function cyclePrimaryPip(): void {
  const primary = findMonitorAtOrigin();
  if (!primary) return;

  const primarySnap = snapshotMonitor(primary);
  const satellite = findSatelliteMonitor();
  const satelliteSnap = satellite ? snapshotMonitor(satellite) : null;

  const pips = readLivePips();
  const focusedAddress =
    hyprland.get_focused_client()?.address.replace(/^0x/, "") ?? null;
  const cursor = snapshotCursor();

  const cycle = computeCycle(
    pips,
    primarySnap,
    satelliteSnap,
    focusedAddress,
    cursor,
  );

  const batch = buildCycleBatch(cycle, primarySnap, satelliteSnap);
  if (batch.length === 0) return;
  sendBatch([...batch, ...buildRestoreTail(focusedAddress, cursor)]);
}
