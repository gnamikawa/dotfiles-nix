import { createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import GLib from "gi://GLib?version=2.0";
import {
  CARD_GAP_PX,
  lastHistoryStep,
  notificationHistory,
  type NotificationMessage,
} from "../../common/notifications";
import { systemMenuOpen } from "../../common/system-menu";
import { Card } from "../notifications/Notifications";

const PART_OF_A_PAGE_PER_STEP = 0.5;
const TALLEST_PX = 480;

function arrivalTime(unixSeconds: number): string {
  const arrived = GLib.DateTime.new_from_unix_local(unixSeconds);
  const now = GLib.DateTime.new_now_local();
  const isToday = arrived.format("%F") === now.format("%F");
  return arrived.format(isToday ? "%-I:%M %p" : "%b %-d, %-I:%M %p") ?? "";
}

export default function NotificationHistory() {
  let lastShown: NotificationMessage[] = [];
  const messages = createComputed(() => {
    if (systemMenuOpen()) lastShown = [...notificationHistory()];
    return lastShown;
  });

  let scroller: Gtk.ScrolledWindow | null = null;
  createEffect(() => {
    const step = lastHistoryStep();
    if (!step || !scroller) return;
    const { vadjustment } = scroller;
    const distance = vadjustment.pageSize * PART_OF_A_PAGE_PER_STEP;
    const direction = step.towards === "older" ? 1 : -1;
    vadjustment.set_value(vadjustment.value + direction * distance);
  });
  createEffect(() => {
    if (systemMenuOpen()) scroller?.vadjustment.set_value(0);
  });

  return (
    <scrolledwindow
      class="notification-history"
      halign={Gtk.Align.END}
      valign={Gtk.Align.END}
      hscrollbarPolicy={Gtk.PolicyType.NEVER}
      propagateNaturalHeight
      maxContentHeight={TALLEST_PX}
      $={(self) => (scroller = self)}
    >
      <box class="notification-history-beside-scrollbar">
        <With value={messages}>
          {(shown) => (
            <box
              orientation={Gtk.Orientation.VERTICAL}
              valign={Gtk.Align.END}
              spacing={CARD_GAP_PX}
            >
              <label
                class="notification-history-empty text-label-13"
                visible={shown.length === 0}
                label="No notifications yet"
              />
              {shown.map((message) => (
                <Card message={message} time={arrivalTime(message.arrivedAt)} />
              ))}
            </box>
          )}
        </With>
      </box>
    </scrolledwindow>
  );
}
