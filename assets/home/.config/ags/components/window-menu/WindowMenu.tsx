import { createBinding, createComputed, With } from "ags";
import { Gdk, Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import { onClickRelease } from "../../common/click";
import { lucideIcon } from "../../common/icons";
import { PLATE_HEIGHT_PX } from "../../common/monitor-plate";
import { isPip, windowIconName, windowLabel } from "../../common/window-label";
import {
  focusClickedWindow,
  labelCharsThatFit,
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
  labelChars,
}: {
  client: AstalHyprland.Client;
  current: boolean;
  labelChars: number;
}) {
  const window = {
    class: client.get_class() || "",
    title: client.get_title() || "",
  };
  return (
    <box
      class={`window-menu-row ${current ? "current" : ""}`}
      spacing={8}
      $={(self) => onClickRelease(self, () => focusClickedWindow(client))}
    >
      <image
        iconName={windowIconName(window.class, isInstalledIcon)}
        pixelSize={16}
      />
      <label
        visible={labelChars > 0}
        label={windowLabel(window)}
        xalign={0}
        hexpand
        ellipsize={3}
        maxWidthChars={labelChars}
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

export default function WindowMenu({ roomPx }: { roomPx: number }) {
  const view = createComputed(() => {
    focusedWorkspace();
    clients();
    const windows = peekClients();
    return {
      columns: windowMenuColumns(windows),
      labelChars: labelCharsThatFit(windows.length, roomPx),
      currentAddress: focusedClient()?.address ?? null,
    };
  });

  return (
    <box heightRequest={PLATE_HEIGHT_PX}>
      <With value={view}>
        {({ columns, labelChars, currentAddress }) =>
          columns.length === 0 ? (
            <box />
          ) : (
            <box
              class="window-menu"
              halign={Gtk.Align.START}
              valign={Gtk.Align.START}
              spacing={4}
            >
              {columns.map((column) => (
                <box orientation={Gtk.Orientation.VERTICAL}>
                  {column.map((client) => (
                    <WindowRow
                      client={client}
                      current={client.address === currentAddress}
                      labelChars={labelChars}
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
