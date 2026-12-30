import { createBinding, createComputed, With } from "ags";
import { Gdk, Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import { onClickRelease } from "../../common/click";
import { focusWindow } from "../../common/hypr-dispatch";
import { lucideIcon } from "../../common/icons";
import { isPip, windowIconName, windowLabel } from "../../common/window-label";
import {
  addressOf,
  peekClients,
  windowMenuColumns,
} from "../../common/window-menu";

const hyprland = AstalHyprland.get_default();

const focusedClient = createBinding(hyprland, "focusedClient");
const focusedWorkspace = createBinding(hyprland, "focusedWorkspace");
const clients = createBinding(hyprland, "clients");

function isInstalledIcon(name: string): boolean {
  const display = Gdk.Display.get_default();
  return (
    display !== null && Gtk.IconTheme.get_for_display(display).has_icon(name)
  );
}

function WindowRow({
  client,
  current,
}: {
  client: AstalHyprland.Client;
  current: boolean;
}) {
  const window = {
    class: client.get_class() || "",
    title: client.get_title() || "",
  };
  return (
    <box
      class={`window-menu-row ${current ? "current" : ""}`}
      spacing={10}
      $={(self) => onClickRelease(self, () => focusWindow(addressOf(client)))}
    >
      <image
        iconName={windowIconName(window.class, isInstalledIcon)}
        pixelSize={20}
      />
      <label
        label={windowLabel(window)}
        xalign={0}
        hexpand
        ellipsize={3}
        maxWidthChars={1}
      />
      <image
        class="window-menu-pip"
        visible={isPip(window)}
        gicon={lucideIcon("picture-in-picture-2")}
        pixelSize={14}
      />
    </box>
  );
}

export default function WindowMenu() {
  const view = createComputed(() => {
    focusedWorkspace();
    clients();
    return {
      columns: windowMenuColumns(peekClients()),
      currentAddress: focusedClient()?.address ?? null,
    };
  });

  return (
    <box>
      <With value={view}>
        {({ columns, currentAddress }) =>
          columns.length === 0 ? (
            <box />
          ) : (
            <box class="window-menu" halign={Gtk.Align.START} spacing={8}>
              {columns.map((column) => (
                <box orientation={Gtk.Orientation.VERTICAL}>
                  {column.map((client) => (
                    <WindowRow
                      client={client}
                      current={client.address === currentAddress}
                    />
                  ))}
                </box>
              ))}
            </box>
          )
        }
      </With>
    </box>
  );
}
