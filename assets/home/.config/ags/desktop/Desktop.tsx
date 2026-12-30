import { createBinding, createComputed, For, onCleanup, This } from "ags";
import type { Accessor } from "ags";
import app from "ags/gtk4/app";
import Astal from "gi://Astal?version=4.0";
import Gdk from "gi://Gdk?version=4.0";
import AstalHyprland from "gi://AstalHyprland";
import Bar from "../components/bar/Bar";
import WindowMenu from "../components/window-menu/WindowMenu";
import WindowContext from "../components/window-context/WindowContext";
import Runner from "../components/runner/Runner";
import SystemMenu from "../components/system-menu/SystemMenu";
import MonitorId from "../components/monitor-id/MonitorId";
import Osd from "../components/osd/Osd";
import PairingCard from "../components/pairing-card/PairingCard";
import { findPrimaryMonitor } from "../common/monitors";
import {
  MENU_TOP_PX,
  menuWindows,
  windowMenuOpen,
} from "../common/window-menu";
import {
  audioScope,
  focusedStreams,
  windowContextOpen,
} from "../common/window-context";
import { runnerOpen } from "../common/runner";
import { systemMenuOpen } from "../common/system-menu";
import { workspaceVizOpen } from "../common/workspace-viz";
import { OSD_HEIGHT_PX, osdOpen } from "../common/osd";
import { pairingCardOpen, pairingRequest } from "../common/pairing";

const hyprland = AstalHyprland.get_default();
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace");
const clients = createBinding(hyprland, "clients");

const MARGIN_CLEARING_THE_BAR = 80;
const HUD_CORNER_MARGIN_OFF_THE_TILE_GAP = 32;
const GAP_ABOVE_THE_OSD = 12;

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
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { BOTTOM, RIGHT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  const open = openOnFocusedMonitorOnly(windowContextOpen, connector ?? "");
  const openForAWindowWithAudio = createComputed(() => {
    const isOpen = open();
    const forThisWindow = audioScope() === "window";
    const hasAudio = focusedStreams().length > 0;
    return isOpen && forThisWindow && hasAudio;
  });
  const marginClearingTheOsd = createComputed(() => {
    const osdIsHere =
      osdOpen() && findPrimaryMonitor()?.connector === connector;
    return osdIsHere
      ? HUD_CORNER_MARGIN_OFF_THE_TILE_GAP + OSD_HEIGHT_PX + GAP_ABOVE_THE_OSD
      : HUD_CORNER_MARGIN_OFF_THE_TILE_GAP;
  });

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openForAWindowWithAudio}
      class="window-context-window"
      namespace="ags-window-context"
      name={`window-context-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={BOTTOM | RIGHT}
      marginBottom={marginClearingTheOsd}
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
}
