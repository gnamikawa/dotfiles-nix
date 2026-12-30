import { createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import { onClickRelease } from "../../common/click";
import {
  dismissNotification,
  type NotificationMessage,
  notificationStack,
} from "../../common/notifications";

const ELLIPSIZE_END = 3;
const WRAP_WORD_CHAR = 2;
const WIDEST_LINE_CHARS = 60;
const MOST_BODY_LINES = 4;

function Message({ message }: { message: NotificationMessage }) {
  return (
    <box
      class={`notifications-message ${message.urgency}`}
      orientation={Gtk.Orientation.VERTICAL}
      halign={Gtk.Align.END}
      $={(self) => onClickRelease(self, () => dismissNotification(message.id))}
    >
      <label
        visible={message.summary !== ""}
        label={message.summary}
        xalign={0}
        ellipsize={ELLIPSIZE_END}
        maxWidthChars={WIDEST_LINE_CHARS}
      />
      <label
        class="notifications-body"
        visible={message.body !== ""}
        label={message.body}
        xalign={0}
        wrap
        wrapMode={WRAP_WORD_CHAR}
        lines={MOST_BODY_LINES}
        ellipsize={ELLIPSIZE_END}
        maxWidthChars={WIDEST_LINE_CHARS}
      />
    </box>
  );
}

export default function Notifications() {
  let plate: Gtk.Box | null = null;
  createEffect(() => {
    notificationStack();
    const window = plate?.get_root();
    if (window && "set_default_size" in window) {
      (window as Gtk.Window).set_default_size(-1, -1);
    }
    plate?.queue_resize();
  });

  return (
    <box $={(self) => (plate = self)} class="notifications">
      <With value={notificationStack}>
        {(messages) => (
          <box orientation={Gtk.Orientation.VERTICAL} hexpand>
            {messages.map((message) => (
              <Message message={message} />
            ))}
          </box>
        )}
      </With>
    </box>
  );
}
