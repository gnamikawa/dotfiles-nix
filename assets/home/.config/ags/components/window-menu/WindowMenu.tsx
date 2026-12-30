import {
  type Accessor,
  createBinding,
  createComputed,
  createEffect,
  With,
} from "ags";
import { Gdk, Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import GLib from "gi://GLib?version=2.0";
import { onClickRelease } from "../../common/click";
import { lucideIcon } from "../../common/icons";
import { PLATE_HEIGHT_PX } from "../../common/monitor-plate";
import { terminalPlace } from "../../common/terminal-place";
import {
  isPip,
  isTerminal,
  windowIconName,
  windowLabel,
} from "../../common/window-label";
import {
  focusClickedWindow,
  menuWindows,
  ROW_HEIGHT_PX,
  rowScrolledToTop,
  VISIBLE_ROWS,
} from "../../common/window-menu";

const ELLIPSIZE_START = 1;
const ELLIPSIZE_END = 3;
const HOME_FOLDER = GLib.path_get_basename(GLib.get_home_dir());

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

function WindowRow({ client }: { client: AstalHyprland.Client }) {
  const window = {
    class: client.get_class() || "",
    title: client.get_title() || "",
  };
  const place = isTerminal(window) ? terminalPlace(client.pid) : null;
  const { name, detail } = windowLabel(window, place, HOME_FOLDER);
  return (
    <box
      class="window-menu-row"
      spacing={10}
      $={(self) => {
        onClickRelease(self, () => focusClickedWindow(client));
        createEffect(() => {
          if (focusedClient()?.address === client.address)
            self.add_css_class("current");
          else self.remove_css_class("current");
        });
      }}
    >
      <image
        iconName={windowIconName(window.class, isInstalledIcon)}
        pixelSize={16}
      />
      <label
        label={name}
        xalign={0}
        hexpand
        ellipsize={ELLIPSIZE_END}
        maxWidthChars={1}
      />
      <label
        class="window-menu-detail"
        visible={detail !== ""}
        label={detail}
        xalign={1}
        ellipsize={ELLIPSIZE_START}
        maxWidthChars={28}
      />
      <image
        class="window-menu-detail"
        visible={isPip(window)}
        gicon={lucideIcon("picture-in-picture-2")}
        pixelSize={14}
      />
    </box>
  );
}

export default function WindowMenu({ open }: { open: Accessor<boolean> }) {
  let lastShown: AstalHyprland.Client[] = [];
  const windows = createComputed(() => {
    focusedWorkspace();
    clients();
    if (open()) lastShown = menuWindows();
    return lastShown;
  });

  let scroller: Gtk.ScrolledWindow | null = null;
  function keepCurrentRowInView(): void {
    const shown = windows.peek();
    const current = shown.findIndex(
      (client) => client.address === hyprland.focusedClient?.address,
    );
    scroller?.vadjustment.set_value(
      rowScrolledToTop(current, shown.length) * ROW_HEIGHT_PX,
    );
  }
  createEffect(() => {
    windows();
    focusedClient();
    keepCurrentRowInView();
  });

  return (
    <box heightRequest={PLATE_HEIGHT_PX}>
      <scrolledwindow
        class="window-menu"
        visible={windows((shown) => shown.length > 0)}
        valign={Gtk.Align.START}
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        overlayScrolling={false}
        propagateNaturalHeight
        maxContentHeight={VISIBLE_ROWS * ROW_HEIGHT_PX}
        $={(self) => {
          scroller = self;
          self.vadjustment.connect("changed", keepCurrentRowInView);
        }}
      >
        <box>
          <With value={windows}>
            {(shown) => (
              <box orientation={Gtk.Orientation.VERTICAL} hexpand>
                {shown.map((client) => (
                  <WindowRow client={client} />
                ))}
              </box>
            )}
          </With>
        </box>
      </scrolledwindow>
    </box>
  );
}
