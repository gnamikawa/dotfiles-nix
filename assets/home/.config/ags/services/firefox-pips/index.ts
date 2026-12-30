import AstalHyprland from "gi://AstalHyprland";
import GLib from "gi://GLib?version=2.0";
import { createEventCoordinator } from "../../common/event-coordinator";
import {
  buildMoveWindowToWorkspaceSilent,
  buildRestoreTail,
  sendBatch,
} from "../../common/hypr-dispatch";
import {
  isPipClient,
  sendEveryPipToTheSatellite,
  sendNewPipsToTheSatellite,
} from "../window-orchestrator/policies/firefox-pip";
import { askFirefox } from "./ask-firefox";
import { PARKING_WORKSPACE, parkingMoves } from "./parking";

const TITLES_SETTLE_MS = 400;

const hyprland = AstalHyprland.get_default();
const workspaceBeforeParking = new Map<string, number>();

function firefoxClients(): AstalHyprland.Client[] {
  return hyprland.get_clients().filter((c) => c.initialClass === "firefox");
}

function isParked(client: AstalHyprland.Client): boolean {
  return client.workspace?.name === PARKING_WORKSPACE;
}

async function reconcileParking(): Promise<void> {
  const clients = firefoxClients();
  if (!clients.some((c) => isPipClient(c) || isParked(c))) return;
  const browsers = clients.filter((c) => !isPipClient(c));
  for (const pid of new Set(browsers.map((c) => c.pid))) {
    const ownWindows = browsers.filter((c) => c.pid === pid);
    const { park, bringBack } = parkingMoves(
      ownWindows.map((c) => ({
        address: c.address,
        title: c.title,
        parked: isParked(c),
      })),
      await askFirefox(pid, "windows"),
    );
    for (const { address, workspace } of ownWindows) {
      if (park.includes(address) && workspace)
        workspaceBeforeParking.set(address, workspace.id);
    }
    const focused = hyprland.get_focused_client()?.address ?? null;
    sendBatch([
      ...park.map((address) =>
        buildMoveWindowToWorkspaceSilent(address, PARKING_WORKSPACE),
      ),
      ...bringBack.map((address) =>
        buildMoveWindowToWorkspaceSilent(
          address,
          workspaceBeforeParking.get(address) ?? hyprland.focusedWorkspace.id,
        ),
      ),
      ...(bringBack.length > 0
        ? buildRestoreTail(focused, hyprland.cursorPosition)
        : []),
    ]);
  }
}

const parking = createEventCoordinator({
  delayMs: TITLES_SETTLE_MS,
  run: reconcileParking,
  schedule: (delayMs, callback) =>
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
      callback();
      return GLib.SOURCE_REMOVE;
    }),
  cancel: (id) => GLib.source_remove(id),
});

let poppingOut = false;

export async function popOutEveryVideo(): Promise<void> {
  if (poppingOut) return;
  poppingOut = true;
  sendNewPipsToTheSatellite(true);
  const pids = new Set(firefoxClients().map((c) => c.pid));
  await Promise.all([...pids].map((pid) => askFirefox(pid, "pop-out")));
  sendEveryPipToTheSatellite();
  sendNewPipsToTheSatellite(false);
  poppingOut = false;
  parking.requestDebounced();
}

export async function pauseAndCloseEveryPip(): Promise<void> {
  const pids = new Set(firefoxClients().map((c) => c.pid));
  await Promise.all([...pids].map((pid) => askFirefox(pid, "close")));
  parking.requestDebounced();
}

let started = false;

export function startFirefoxPips(): void {
  if (started) return;
  started = true;
  hyprland.connect("client-added", (_h, client: AstalHyprland.Client) => {
    if (client.initialClass === "firefox") parking.requestDebounced();
  });
  hyprland.connect("client-removed", () => parking.requestDebounced());
  hyprland.connect("event", (_h, name: string, details: string) => {
    if (name !== "windowtitlev2") return;
    const address = details.split(",")[0];
    if (firefoxClients().some((c) => c.address.replace(/^0x/, "") === address))
      parking.requestDebounced();
  });
}
