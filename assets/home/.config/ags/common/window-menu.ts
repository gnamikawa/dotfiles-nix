import { createState } from "ags";
import AstalHyprland from "gi://AstalHyprland";
import { focusWindow } from "./hypr-dispatch";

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

export const ROWS_PER_COLUMN = 4;

export function windowMenuColumns<W>(windows: W[]): W[][] {
  if (windows.length < 2) return [];
  const columns: W[][] = [];
  for (let start = 0; start < windows.length; start += ROWS_PER_COLUMN) {
    columns.push(windows.slice(start, start + ROWS_PER_COLUMN));
  }
  return columns;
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
