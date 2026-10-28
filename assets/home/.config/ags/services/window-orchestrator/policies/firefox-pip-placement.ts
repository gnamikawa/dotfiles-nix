import {
  buildMoveWindowExact,
  buildMoveWindowToWorkspaceSilent,
  buildResizeWindow,
  buildSetFloating,
  buildSetFullscreen,
  buildSetPinned,
} from "../../../common/hypr-dispatch-builders";

export const PIP_WIDTH = 426;
export const PIP_HEIGHT = 240;
export const BAR_HEIGHT = 41;
export const INSET = 41;
export const CASCADE_STEP = 40;

export interface PipSnapshot {
  address: string;
  floating: boolean;
  monitorId: number;
  workspaceId: number | null;
  x: number;
  y: number;
  width: number;
  height: number;
  fullscreen: boolean;
}

export interface MonitorSnapshot {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  activeWorkspaceId: number;
}

export interface CursorPosition {
  x: number;
  y: number;
}

export type Cycle =
  | { kind: "noop" }
  | {
      kind: "unfullscreen";
      pip: PipSnapshot;
      displaced: PipSnapshot | null;
    }
  | {
      kind: "sweep";
      dock: PipSnapshot | null;
      tile: PipSnapshot[];
    }
  | { kind: "demotePrimary"; pip: PipSnapshot }
  | { kind: "fullscreenPrimary"; pip: PipSnapshot }
  | { kind: "promoteSecondary"; pip: PipSnapshot }
  | { kind: "swap"; promote: PipSnapshot; demote: PipSnapshot };

export interface FloatingPlacement {
  kind: "floating";
  monitor: MonitorSnapshot;
  x: number;
  y: number;
}

export interface TiledPlacement {
  kind: "tiled";
  monitor: MonitorSnapshot;
}

export type Placement = FloatingPlacement | TiledPlacement;

export function placementFor(
  primary: MonitorSnapshot,
  pipsOnPrimary: number,
  satellite: MonitorSnapshot | null,
): Placement {
  if (pipsOnPrimary === 0) {
    const corner = primaryCorner(primary);
    return { kind: "floating", monitor: primary, x: corner.x, y: corner.y };
  }

  if (satellite) {
    return { kind: "tiled", monitor: satellite };
  }

  const corner = primaryCorner(primary);
  return {
    kind: "floating",
    monitor: primary,
    x: corner.x - pipsOnPrimary * CASCADE_STEP,
    y: corner.y + pipsOnPrimary * CASCADE_STEP,
  };
}

export function buildPlacementBatch(
  client: PipSnapshot,
  placement: Placement,
): string[] {
  const batch: string[] = [];
  const targetWorkspaceId = placement.monitor.activeWorkspaceId;
  const targetsFloating = placement.kind === "floating";

  if (!targetsFloating) {
    batch.push(buildSetPinned(client.address, false));
  }

  batch.push(buildSetFloating(client.address, targetsFloating));

  if (client.workspaceId !== targetWorkspaceId) {
    batch.push(
      buildMoveWindowToWorkspaceSilent(client.address, targetWorkspaceId),
    );
  }

  if (placement.kind === "floating") {
    batch.push(buildResizeWindow(client.address, PIP_WIDTH, PIP_HEIGHT));
    batch.push(buildMoveWindowExact(client.address, placement.x, placement.y));
    batch.push(buildSetPinned(client.address, true));
  }

  return batch;
}

function primaryCorner(primary: MonitorSnapshot): {
  x: number;
  y: number;
} {
  return {
    x: primary.x + primary.width - PIP_WIDTH - INSET,
    y: primary.y + BAR_HEIGHT + INSET,
  };
}

function isExactlyAtPrimaryPose(
  pip: PipSnapshot,
  primary: MonitorSnapshot,
): boolean {
  if (!pip.floating) return false;
  if (pip.monitorId !== primary.id) return false;
  const corner = primaryCorner(primary);
  return (
    pip.x === corner.x &&
    pip.y === corner.y &&
    pip.width === PIP_WIDTH &&
    pip.height === PIP_HEIGHT
  );
}

function rectContains(pip: PipSnapshot, cursor: CursorPosition): boolean {
  return (
    cursor.x >= pip.x &&
    cursor.x < pip.x + pip.width &&
    cursor.y >= pip.y &&
    cursor.y < pip.y + pip.height
  );
}

function pickFocusedThenHoveredThenReadingOrder(
  pool: PipSnapshot[],
  focusedAddress: string | null,
  cursor: CursorPosition | null,
): PipSnapshot {
  const focused =
    focusedAddress !== null
      ? (pool.find((p) => p.address === focusedAddress) ?? null)
      : null;
  if (focused) return focused;

  const hovered = cursor
    ? (pool.find((p) => rectContains(p, cursor)) ?? null)
    : null;
  if (hovered) return hovered;

  return [...pool].sort((a, b) => a.y - b.y || a.x - b.x)[0]!;
}

export function computeCycle(
  pips: PipSnapshot[],
  primary: MonitorSnapshot,
  satellite: MonitorSnapshot | null,
  focusedAddress: string | null,
  cursor: CursorPosition | null,
): Cycle {
  const pickBest = (pool: PipSnapshot[]) =>
    pickFocusedThenHoveredThenReadingOrder(pool, focusedAddress, cursor);
  const fullscreens = pips.filter((p) => p.fullscreen);
  const nonFullscreen = pips.filter((p) => !p.fullscreen);
  const primaryPip =
    nonFullscreen.find((p) => isExactlyAtPrimaryPose(p, primary)) ?? null;
  const strays = nonFullscreen.filter((p) => p.floating && p !== primaryPip);
  const secondaries = nonFullscreen.filter((p) => !p.floating);

  if (fullscreens.length > 0) {
    return {
      kind: "unfullscreen",
      pip: pickBest(fullscreens),
      displaced: primaryPip,
    };
  }

  if (strays.length > 0) {
    if (primaryPip === null) {
      const dock = pickBest(strays);
      const tile = strays.filter((s) => s.address !== dock.address);
      return { kind: "sweep", dock, tile };
    }
    return { kind: "sweep", dock: null, tile: strays };
  }

  if (primaryPip !== null && secondaries.length === 0) {
    return satellite !== null
      ? { kind: "demotePrimary", pip: primaryPip }
      : { kind: "fullscreenPrimary", pip: primaryPip };
  }

  if (primaryPip === null && secondaries.length > 0) {
    return { kind: "promoteSecondary", pip: pickBest(secondaries) };
  }

  if (primaryPip !== null && secondaries.length > 0) {
    return { kind: "swap", promote: pickBest(secondaries), demote: primaryPip };
  }

  return { kind: "noop" };
}

function dockBatch(pip: PipSnapshot, primary: MonitorSnapshot): string[] {
  const batch: string[] = [];
  const corner = primaryCorner(primary);

  batch.push(buildSetFloating(pip.address, true));
  if (pip.workspaceId !== primary.activeWorkspaceId) {
    batch.push(
      buildMoveWindowToWorkspaceSilent(pip.address, primary.activeWorkspaceId),
    );
  }
  batch.push(buildResizeWindow(pip.address, PIP_WIDTH, PIP_HEIGHT));
  batch.push(buildMoveWindowExact(pip.address, corner.x, corner.y));
  batch.push(buildSetPinned(pip.address, true));
  return batch;
}

function tileBatch(
  pip: PipSnapshot,
  primary: MonitorSnapshot,
  satellite: MonitorSnapshot | null,
): string[] {
  const batch: string[] = [];
  const targetWorkspace =
    satellite !== null
      ? satellite.activeWorkspaceId
      : primary.activeWorkspaceId;

  batch.push(buildSetPinned(pip.address, false));
  batch.push(buildSetFloating(pip.address, false));
  if (pip.workspaceId !== targetWorkspace) {
    batch.push(buildMoveWindowToWorkspaceSilent(pip.address, targetWorkspace));
  }
  return batch;
}

export function buildCycleBatch(
  cycle: Cycle,
  primary: MonitorSnapshot,
  satellite: MonitorSnapshot | null,
): string[] {
  switch (cycle.kind) {
    case "noop":
      return [];

    case "unfullscreen": {
      const batch: string[] = [];
      batch.push(buildSetFullscreen(cycle.pip.address, false));
      batch.push(...dockBatch(cycle.pip, primary));
      if (cycle.displaced) {
        batch.push(...tileBatch(cycle.displaced, primary, satellite));
      }
      return batch;
    }

    case "sweep": {
      const batch: string[] = [];
      for (const stray of cycle.tile) {
        batch.push(...tileBatch(stray, primary, satellite));
      }
      if (cycle.dock) {
        batch.push(...dockBatch(cycle.dock, primary));
      }
      return batch;
    }

    case "demotePrimary":
      return tileBatch(cycle.pip, primary, satellite);

    case "fullscreenPrimary":
      return [buildSetFullscreen(cycle.pip.address, true)];

    case "promoteSecondary":
      return dockBatch(cycle.pip, primary);

    case "swap": {
      const batch: string[] = [];
      batch.push(...dockBatch(cycle.promote, primary));
      batch.push(...tileBatch(cycle.demote, primary, satellite));
      return batch;
    }
  }
}
