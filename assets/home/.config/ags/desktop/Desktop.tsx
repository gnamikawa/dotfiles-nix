import { createBinding, createComputed, For, onCleanup, This } from "ags";
import type { Accessor } from "ags";
import app from "ags/gtk4/app";
import Astal from "gi://Astal?version=4.0";
import Gdk from "gi://Gdk?version=4.0";
import Gtk from "gi://Gtk?version=4.0";
import AstalHyprland from "gi://AstalHyprland";
import Bar from "../components/bar/Bar";
import WindowMenu from "../components/window-menu/WindowMenu";
import WindowContext from "../components/window-context/WindowContext";
import Runner from "../components/runner/Runner";
import SystemMenu from "../components/system-menu/SystemMenu";
import MonitorId from "../components/monitor-id/MonitorId";
import Osd from "../components/osd/Osd";
import PairingCard from "../components/pairing-card/PairingCard";
import Notifications from "../components/notifications/Notifications";
import { findPrimaryMonitor } from "../common/monitors";
import {
  MENU_TOP_PX,
  MENU_WIDTH_PX,
  menuHeight,
  menuWindows,
  windowMenuOpen,
} from "../common/window-menu";
import {
  audioScope,
  clearOf,
  computePlacement,
  type Geom,
  focusedStreams,
  geometryIsOfFocusedWindow,
  hyprlandKeepsLayersOnWindows,
  liveGeom,
  offsetFromWindow,
  windowContextOpen,
} from "../common/window-context";
import { runnerOpen } from "../common/runner";
import { systemMenuOpen } from "../common/system-menu";
import { workspaceVizOpen } from "../common/workspace-viz";
import { OSD_HEIGHT_PX, OSD_WIDTH_PX, osdOpen } from "../common/osd";
import { pairingCardOpen, pairingRequest } from "../common/pairing";
import { CARD_GAP_PX, notificationStackOpen } from "../common/notifications";

const hyprland = AstalHyprland.get_default();
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace");
const clients = createBinding(hyprland, "clients");

const cardFollowsItsWindow = hyprlandKeepsLayersOnWindows();

const MARGIN_CLEARING_THE_BAR = 80;
const HUD_CORNER_MARGIN_OFF_THE_TILE_GAP = 32;

function naturalSizeOf(widget: Gtk.Widget | null) {
  const along = (orientation: Gtk.Orientation) =>
    widget?.measure(orientation, -1)[1] ?? 0;
  return {
    w: along(Gtk.Orientation.HORIZONTAL),
    h: along(Gtk.Orientation.VERTICAL),
  };
}

function openOnFocusedMonitorOnly(open: Accessor<boolean>, connector: string) {
  return createComputed(
    () => open() && focusedWorkspace()?.monitor?.name === connector,
  );
}

function BarSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { TOP, LEFT, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible
      class="bar"
      namespace="ags-bar"
      name={`bar-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.EXCLUSIVE}
      anchor={TOP | LEFT | RIGHT}
      application={app}
    >
      <Bar />
    </window>
  ) : (
    <></>
  );
}

function WindowMenuSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { TOP, LEFT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  const open = openOnFocusedMonitorOnly(windowMenuOpen, connector ?? "");
  const openWithSomethingToSwitchTo = createComputed(() => {
    clients();
    return open() && menuWindows().length > 0;
  });

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openWithSomethingToSwitchTo}
      class="window-menu-window"
      namespace="ags-window-menu"
      name={`window-menu-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={TOP | LEFT}
      marginTop={MENU_TOP_PX}
      application={app}
    >
      <WindowMenu open={open} />
    </window>
  ) : (
    <></>
  );
}

function WindowContextSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window | undefined;
  const connector = gdkmonitor.connector;
  const { TOP, LEFT, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window?.destroy());

  let lastGeometry: Geom | null = null;
  const placement = createComputed(() => {
    lastGeometry = liveGeom() ?? lastGeometry;
    const geometry = lastGeometry;
    const card = naturalSizeOf(window?.get_child() ?? null);
    clients();
    const rows = windowMenuOpen() ? menuWindows().length : 0;
    const osdIsHere =
      osdOpen() && findPrimaryMonitor()?.connector === connector;
    let onScreen = computePlacement(geometry, card);
    if (rows > 0) {
      const menu = {
        left: 0,
        top: MENU_TOP_PX,
        right: MENU_WIDTH_PX,
        bottom: MENU_TOP_PX + menuHeight(rows),
      };
      onScreen = clearOf(menu, "below", onScreen, geometry, card);
    }
    if (osdIsHere && geometry) {
      const right = geometry.monW - HUD_CORNER_MARGIN_OFF_THE_TILE_GAP;
      const bottom = geometry.monH - HUD_CORNER_MARGIN_OFF_THE_TILE_GAP;
      const osd = {
        left: right - OSD_WIDTH_PX,
        top: bottom - OSD_HEIGHT_PX,
        right,
        bottom,
      };
      onScreen = clearOf(osd, "above", onScreen, geometry, card);
    }
    if (!cardFollowsItsWindow) return onScreen;
    const offset = offsetFromWindow(onScreen, geometry, card);
    return {
      connector: onScreen.connector,
      screenEdge: "left" as const,
      marginFromEdge: offset.x,
      marginTop: offset.y,
    };
  });
  const openWhereItsAudioIs = createComputed(() => {
    const isOpen = windowContextOpen();
    const forThisWindow = audioScope() === "window";
    const hasAudio = focusedStreams().length > 0;
    const isHere = liveGeom()?.connector === connector;
    const isMeasured = geometryIsOfFocusedWindow();
    return isOpen && forThisWindow && hasAudio && isHere && isMeasured;
  });
  const marginTop = placement((p) => p.marginTop);
  const marginFromEdge = placement((p) => p.marginFromEdge);
  const anchor = placement(
    (p) => TOP | (p.screenEdge === "right" ? RIGHT : LEFT),
  );

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openWhereItsAudioIs}
      class="window-context-window"
      namespace={
        cardFollowsItsWindow
          ? "ags-window-context@focused-window"
          : "ags-window-context"
      }
      name={`window-context-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={anchor}
      marginTop={marginTop}
      marginLeft={marginFromEdge}
      marginRight={marginFromEdge}
      application={app}
    >
      <WindowContext />
    </window>
  ) : (
    <></>
  );
}

function RunnerSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { TOP } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openOnFocusedMonitorOnly(runnerOpen, connector)}
      class="runner-window"
      namespace="ags-runner"
      name={`runner-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.IGNORE}
      keymode={Astal.Keymode.EXCLUSIVE}
      anchor={TOP}
      marginTop={MARGIN_CLEARING_THE_BAR}
      application={app}
    >
      <Runner />
    </window>
  ) : (
    <></>
  );
}

function SystemMenuSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { TOP, BOTTOM, LEFT, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openOnFocusedMonitorOnly(systemMenuOpen, connector)}
      class="system-menu-window"
      namespace="ags-system-menu"
      name={`system-menu-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={TOP | BOTTOM | LEFT | RIGHT}
      application={app}
    >
      <SystemMenu />
    </window>
  ) : (
    <></>
  );
}

function MonitorIdSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { BOTTOM, LEFT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={workspaceVizOpen}
      class="monitor-id-window"
      namespace="ags-monitor-id"
      name={`monitor-id-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={BOTTOM | LEFT}
      marginBottom={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      marginLeft={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      application={app}
    >
      <MonitorId connector={connector} />
    </window>
  ) : (
    <></>
  );
}

function OsdSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { BOTTOM, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={osdOpen}
      class="osd-window"
      namespace="ags-osd"
      name={`osd-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={BOTTOM | RIGHT}
      marginBottom={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      marginRight={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      application={app}
    >
      <Osd />
    </window>
  ) : (
    <></>
  );
}

function PairingCardSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  const takesKeysOnlyToTypeAPin = pairingRequest((request) =>
    request?.kind === "enter-pin"
      ? Astal.Keymode.EXCLUSIVE
      : Astal.Keymode.NONE,
  );

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openOnFocusedMonitorOnly(pairingCardOpen, connector)}
      class="pairing-card-window"
      namespace="ags-pairing-card"
      name={`pairing-card-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      keymode={takesKeysOnlyToTypeAPin}
      anchor={RIGHT}
      application={app}
    >
      <PairingCard />
    </window>
  ) : (
    <></>
  );
}

function NotificationsSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { BOTTOM, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  const openUnlessTheHistoryIs = createComputed(
    () => notificationStackOpen() && !systemMenuOpen(),
  );
  const marginClearingTheOsd = createComputed(() =>
    osdOpen() && findPrimaryMonitor()?.connector === connector
      ? HUD_CORNER_MARGIN_OFF_THE_TILE_GAP + OSD_HEIGHT_PX + CARD_GAP_PX
      : HUD_CORNER_MARGIN_OFF_THE_TILE_GAP,
  );

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openOnFocusedMonitorOnly(openUnlessTheHistoryIs, connector)}
      class="notifications-window"
      namespace="ags-notifications"
      name={`notifications-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={BOTTOM | RIGHT}
      marginBottom={marginClearingTheOsd}
      marginRight={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      application={app}
    >
      <Notifications />
    </window>
  ) : (
    <></>
  );
}

export default function mountDesktop(): void {
  const monitors = createBinding(app, "monitors");
  const primaryOnlyAsOneItemList = monitors((all) => {
    const p = findPrimaryMonitor(all);
    return p ? [p] : [];
  });
  // Never wrap these <For> loops in <>…</>: each is already a gnim Fragment, and gnim rejects nesting.
  <For each={primaryOnlyAsOneItemList}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <BarSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={primaryOnlyAsOneItemList}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <OsdSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <WindowMenuSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <WindowContextSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <RunnerSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <SystemMenuSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <MonitorIdSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <PairingCardSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
  <For each={monitors}>
    {(monitor: Gdk.Monitor) => (
      <This this={app}>
        <NotificationsSurface gdkmonitor={monitor} />
      </This>
    )}
  </For>;
}
