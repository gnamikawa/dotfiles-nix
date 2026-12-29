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
import { PLATE_WIDTH_PX } from "../common/monitor-plate";
import { windowMenuOpen } from "../common/window-menu";
import {
  audioScope,
  computeGlobalPlacement,
  computePlacement,
  focusedStreams,
  liveGeom,
  windowContextOpen,
} from "../common/window-context";
import { runnerOpen } from "../common/runner";
import { systemMenuOpen } from "../common/system-menu";
import { workspaceVizOpen } from "../common/workspace-viz";
import { osdOpen } from "../common/osd";
import { pairingCardOpen, pairingRequest } from "../common/pairing";

const hyprland = AstalHyprland.get_default();
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace");

const MARGIN_CLEARING_THE_BAR = 80;
const HUD_CORNER_MARGIN_OFF_THE_TILE_GAP = 32;
const GAP_BESIDE_THE_PLATE = 12;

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
  const { BOTTOM, LEFT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openOnFocusedMonitorOnly(windowMenuOpen, connector)}
      class="window-menu-window"
      namespace="ags-window-menu"
      name={`window-menu-${connector}`}
      gdkmonitor={gdkmonitor}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={BOTTOM | LEFT}
      marginBottom={HUD_CORNER_MARGIN_OFF_THE_TILE_GAP}
      marginLeft={
        HUD_CORNER_MARGIN_OFF_THE_TILE_GAP +
        PLATE_WIDTH_PX +
        GAP_BESIDE_THE_PLATE
      }
      application={app}
    >
      <WindowMenu />
    </window>
  ) : (
    <></>
  );
}

function WindowContextSurface({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  let window: Astal.Window;
  const connector = gdkmonitor.connector;
  const { TOP, LEFT } = Astal.WindowAnchor;

  onCleanup(() => window.destroy());

  const placement = createComputed(() => {
    const windowPlacement = computePlacement(liveGeom());
    return audioScope() === "global"
      ? computeGlobalPlacement(
          focusedWorkspace()?.monitor?.name ?? null,
          gdkmonitor.geometry.width,
          MARGIN_CLEARING_THE_BAR,
        )
      : windowPlacement;
  });
  const openWhereItsAudioIs = createComputed(() => {
    const hasAudio = audioScope() === "global" || focusedStreams().length > 0;
    return (
      windowContextOpen() && hasAudio && placement().connector === connector
    );
  });
  const marginTop = placement((p) => p.marginTop);
  const marginLeft = placement((p) => p.marginLeft);

  return connector ? (
    <window
      $={(self) => (window = self)}
      visible={openWhereItsAudioIs}
      class="window-context-window"
      namespace="ags-window-context"
      name={`window-context-${connector}`}
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.OVERLAY}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={TOP | LEFT}
      marginTop={marginTop}
      marginLeft={marginLeft}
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
