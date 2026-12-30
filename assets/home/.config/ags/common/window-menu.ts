import { createState } from "ags";
import AstalHyprland from "gi://AstalHyprland";
import { focusWindow, focusWindowKeepingCursor } from "./hypr-dispatch";

const [state, set] = createState(false);
export const windowMenuOpen = state;
export const setWindowMenuOpen = set;

const hyprland = AstalHyprland.get_default();

export function addressOf(client: AstalHyprland.Client): string {
  const address = client.address ?? "";
  return address.startsWith("0x") ? address : `0x${address}`;
}

export function peekClients(): AstalHyprland.Client[] {
  const monitor = hyprland.focusedMonitor;
  const workspace = monitor?.activeWorkspace;
  if (!monitor || !workspace) return [];

  const wsId = workspace.id;
  const monId = monitor.id;
  const seen = new Set<string>();

  return hyprland
    .get_clients()
    .filter((c) => {
      const onPeekedWorkspace =
        c.workspace?.id === wsId || (c.pinned && c.monitor?.id === monId);
      if (!onPeekedWorkspace) return false;
      if (seen.has(c.address)) return false;
      seen.add(c.address);
      return true;
    })
    .sort((a, b) => {
      if (a.y !== b.y) return a.y - b.y;
      if (a.x !== b.x) return a.x - b.x;
      return a.address < b.address ? -1 : 1;
    });
}

export function focusClickedWindow(client: AstalHyprland.Client): void {
  focusWindowKeepingCursor(addressOf(client), hyprland.cursorPosition);
}

export const VISIBLE_ROWS = 6;
export const ROW_HEIGHT_PX = 23;
const ROWS_KEPT_ABOVE_CURRENT = 2;
const FRAME_HEIGHT_PX = 16;
export const MENU_WIDTH_PX = 475;
export const MENU_TOP_PX = 80;

export function menuHeight(rows: number): number {
  return Math.min(rows, VISIBLE_ROWS) * ROW_HEIGHT_PX + FRAME_HEIGHT_PX;
}

export function menuWindows(): AstalHyprland.Client[] {
  const windows = peekClients();
  return windows.length < 2 ? [] : windows;
}

export function rowScrolledToTop(current: number, rows: number): number {
  const lastTop = Math.max(0, rows - VISIBLE_ROWS);
  return Math.max(0, Math.min(current - ROWS_KEPT_ABOVE_CURRENT, lastTop));
}

export function cycleWindowMenu(direction: 1 | -1): void {
  const list = peekClients();
  if (list.length === 0) return;
  const current = hyprland.get_focused_client();
  const currentIdx = list.findIndex((c) => c.address === current?.address);
  const from = currentIdx < 0 ? 0 : currentIdx;
  const next = list[(from + direction + list.length) % list.length];
  focusWindow(addressOf(next));
}
