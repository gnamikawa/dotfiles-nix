import AstalHyprland from "gi://AstalHyprland";
import {
  buildMoveCursor,
  buildSetProp,
  sendBatch,
} from "../../common/hypr-dispatch";

const DIMMED_OPACITY = "0.15";
const FULL_OPACITY = "1.0";

const hyprland = AstalHyprland.get_default();

let active = false;
let focusSubscriptionId: number | null = null;
const touchedAddresses = new Set<string>();

function visibleWorkspaceIds(): Set<number> {
  const ids = new Set<number>();
  for (const monitor of hyprland.monitors) {
    const ws = monitor.activeWorkspace;
    if (ws) ids.add(ws.id);
  }
  return ids;
}

function visibleFloatingAddresses(): string[] {
  const visible = visibleWorkspaceIds();
  return hyprland.clients
    .filter((c) => c.floating && c.workspace && visible.has(c.workspace.id))
    .map((c) => c.address);
}

function dimAndPassThroughExceptFocused(): void {
  const focusedAddress = hyprland.focusedClient?.address;
  const addresses = visibleFloatingAddresses();

  const batch: string[] = [];
  for (const address of addresses) {
    touchedAddresses.add(address);
    batch.push(buildSetProp(address, "opacity_inactive", DIMMED_OPACITY));
    const isFocused = address === focusedAddress;
    batch.push(buildSetProp(address, "no_focus", isFocused ? "false" : "true"));
  }
  appendPointerHitTestRefresh(batch);
  sendBatch(batch);
}

function appendPointerHitTestRefresh(batch: string[]): void {
  if (batch.length === 0) return;
  const pos = hyprland.cursorPosition;
  if (!pos) return;
  batch.push(buildMoveCursor(pos.x, pos.y));
}

function restoreEveryTouchedWindow(): void {
  if (touchedAddresses.size === 0) return;
  const batch: string[] = [];
  for (const address of touchedAddresses) {
    batch.push(buildSetProp(address, "opacity_inactive", FULL_OPACITY));
    batch.push(buildSetProp(address, "no_focus", "false"));
  }
  appendPointerHitTestRefresh(batch);
  sendBatch(batch);
  touchedAddresses.clear();
}

export function enableFloatingDimmer(): void {
  if (active) return;
  active = true;

  dimAndPassThroughExceptFocused();

  focusSubscriptionId = hyprland.connect("notify::focused-client", () => {
    if (!active) return;
    dimAndPassThroughExceptFocused();
  });
}

export function disableFloatingDimmer(): void {
  if (!active) return;
  active = false;

  if (focusSubscriptionId !== null) {
    hyprland.disconnect(focusSubscriptionId);
    focusSubscriptionId = null;
  }

  restoreEveryTouchedWindow();
}
