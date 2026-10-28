import { createBinding, createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import { layoutTick } from "../../common/workspace-viz";
import {
  layoutTagTextKeepingLastShown,
  plateGrid,
  showsLayoutTag,
} from "../../common/monitor-plate";

const hyprland = AstalHyprland.get_default();
const monitorsBinding = createBinding(hyprland, "monitors");
const workspacesBinding = createBinding(hyprland, "workspaces");
const focusedWorkspaceBinding = createBinding(hyprland, "focusedWorkspace");

function readTiledLayoutFromIpc(wsId: number | null): string {
  if (wsId == null) return "";
  try {
    const raw = hyprland.message("j/workspaces");
    const list = JSON.parse(raw) as Array<{ id: number; tiledLayout?: string }>;
    return String(list.find((w) => w.id === wsId)?.tiledLayout ?? "");
  } catch {
    return "";
  }
}

interface Props {
  connector: string;
}

export default function MonitorId({ connector }: Props) {
  const view = createComputed(() => {
    focusedWorkspaceBinding();
    layoutTick();
    const ids = workspacesBinding()
      .filter((w) => w.monitor?.name === connector)
      .map((w) => w.id);
    const activeId =
      monitorsBinding().find((mo) => mo.name === connector)?.activeWorkspace
        ?.id ?? null;
    const grid = plateGrid(ids, activeId);
    return grid ? { ...grid, layout: readTiledLayoutFromIpc(activeId) } : null;
  });

  let plate: Gtk.Box | null = null;
  // <With> rebuilds the grid and GTK can miss the old bounds, leaving stale glyphs; force a full redraw.
  createEffect(() => {
    view();
    plate?.queue_draw();
  });

  let lastShownLayout = "";
  const displayedLayout = createComputed(() => {
    lastShownLayout = layoutTagTextKeepingLastShown(
      lastShownLayout,
      view()?.layout,
    );
    return lastShownLayout;
  });

  return (
    <box
      orientation={Gtk.Orientation.VERTICAL}
      halign={Gtk.Align.CENTER}
      valign={Gtk.Align.END}
      spacing={0}
    >
      <box
        class="monitor-plate-layout-slot"
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.END}
        valign={Gtk.Align.END}
        vexpand={false}
      >
        <label
          class={createComputed(
            () =>
              `monitor-plate-layout-tag ${
                showsLayoutTag(view()?.layout) ? "shown" : "hidden"
              }`,
          )}
          label={displayedLayout}
          halign={Gtk.Align.END}
          valign={Gtk.Align.END}
          vexpand
        />
      </box>
      <box
        $={(self) => (plate = self)}
        class="monitor-plate"
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
      >
        <box hexpand vexpand>
          <With value={view}>
            {(v) => {
              if (v === null) return <box hexpand vexpand />;
              return (
                <box
                  class={`plate-grid plate-grid-${v.sizeClass}`}
                  orientation={Gtk.Orientation.VERTICAL}
                  homogeneous
                  hexpand
                  vexpand
                >
                  {v.rows.map((row) => (
                    <box
                      orientation={Gtk.Orientation.HORIZONTAL}
                      homogeneous
                      hexpand
                      vexpand
                    >
                      {row.map((cell) =>
                        cell === null ? (
                          <box class="plate-cell empty" hexpand vexpand />
                        ) : (
                          <label
                            class={`plate-cell ${cell.current ? "current" : "peer"}`}
                            label={String(cell.id)}
                            hexpand
                            vexpand
                            halign={Gtk.Align.FILL}
                            valign={Gtk.Align.FILL}
                          />
                        ),
                      )}
                    </box>
                  ))}
                </box>
              );
            }}
          </With>
        </box>
        <label
          class="monitor-plate-connector"
          label={connector}
          halign={Gtk.Align.CENTER}
          valign={Gtk.Align.END}
        />
      </box>
    </box>
  );
}
