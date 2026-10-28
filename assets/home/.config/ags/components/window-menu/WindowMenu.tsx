import { createBinding, createComputed, With } from "ags";
import { Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import { onClickRelease } from "../../common/click";
import { addressOf, peekClients } from "../../common/window-menu";
import { focusWindow } from "../../common/hypr-dispatch";

const hyprland = AstalHyprland.get_default();

const focusedClient = createBinding(hyprland, "focusedClient");
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace");
const clients = createBinding(hyprland, "clients");

export default function WindowMenu() {
  const view = createComputed(() => {
    const current = focusedClient();
    const ws = focusedWorkspace();
    const all = clients();
    if (!all || all.length === 0) return null;
    if (!ws) return null;
    const wsClients = peekClients();
    if (wsClients.length === 0) return null;
    return {
      wsClients,
      currentAddress: current?.address ?? null,
      wsName: ws.name ?? String(ws.id),
    };
  });

  return (
    <box class="window-menu-wrap">
      <With value={view}>
        {(d) => {
          if (d === null) return <box />;
          return (
            <box
              class="window-menu"
              orientation={Gtk.Orientation.VERTICAL}
              spacing={0}
            >
              <box class="window-menu-header" spacing={8}>
                <label
                  class="window-menu-header-label"
                  label={`Workspace ${d.wsName}`}
                  xalign={0}
                />
                <label
                  class="window-menu-header-count"
                  label={`${d.wsClients.length}`}
                  hexpand
                  xalign={1}
                />
              </box>
              {d.wsClients.map((client, index) => (
                <box
                  class={`window-menu-row ${
                    client.address === d.currentAddress ? "current" : ""
                  }`}
                  spacing={10}
                  $={(self) =>
                    onClickRelease(self, () => focusWindow(addressOf(client)))
                  }
                >
                  <label class="window-menu-index" label={`${index + 1}`} />
                  <image
                    class="window-menu-icon"
                    iconName={(client.get_class() || "").toLowerCase()}
                    pixelSize={22}
                  />
                  <box
                    orientation={Gtk.Orientation.VERTICAL}
                    hexpand
                    spacing={0}
                  >
                    <label
                      class="window-menu-class"
                      label={client.get_class() || "?"}
                      xalign={0}
                    />
                    <label
                      class="window-menu-title"
                      label={client.get_title() || "(untitled)"}
                      xalign={0}
                      ellipsize={3}
                      maxWidthChars={60}
                    />
                  </box>
                </box>
              ))}
            </box>
          );
        }}
      </With>
    </box>
  );
}
