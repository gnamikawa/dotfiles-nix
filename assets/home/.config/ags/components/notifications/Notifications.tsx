import { createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import { onClickRelease } from "../../common/click";
import {
  CARD_GAP_PX,
  dismissNotification,
  type NotificationMessage,
  notificationStack,
} from "../../common/notifications";

const ELLIPSIZE_END = 3;
const WRAP_WORD_CHAR = 2;
const MOST_BODY_LINES = 4;
const NEVER_WIDEN_THE_CARD = 1;

export function Card({
  message,
  time,
  onClick,
}: {
  message: NotificationMessage;
  time?: string;
  onClick?: () => void;
}) {
  return (
    <box
      class={`notifications-card ${message.urgency}`}
      orientation={Gtk.Orientation.VERTICAL}
      spacing={4}
      $={(self) => {
        if (onClick) onClickRelease(self, onClick);
      }}
    >
      <box spacing={8}>
        <label
          class="notifications-title text-button-14"
          visible={message.summary !== ""}
          label={message.summary}
          xalign={0}
          hexpand
          ellipsize={ELLIPSIZE_END}
          maxWidthChars={NEVER_WIDEN_THE_CARD}
        />
        <label
          class="notifications-time text-label-12"
          visible={time !== undefined}
          label={time ?? ""}
        />
      </box>
      <label
        class="notifications-body text-copy-13"
        visible={message.body !== ""}
        label={message.body}
        xalign={0}
        hexpand
        wrap
        wrapMode={WRAP_WORD_CHAR}
        lines={MOST_BODY_LINES}
        ellipsize={ELLIPSIZE_END}
        maxWidthChars={NEVER_WIDEN_THE_CARD}
      />
    </box>
  );
}

export default function Notifications() {
  let stack: Gtk.Box | null = null;
  createEffect(() => {
    notificationStack();
    const window = stack?.get_root();
    if (window && "set_default_size" in window) {
      (window as Gtk.Window).set_default_size(-1, -1);
    }
    stack?.queue_resize();
  });

  return (
    <box $={(self) => (stack = self)}>
      <With value={notificationStack}>
        {(messages) => (
          <box orientation={Gtk.Orientation.VERTICAL} spacing={CARD_GAP_PX}>
            {messages.map((message) => (
              <Card
                message={message}
                onClick={() => dismissNotification(message.id)}
              />
            ))}
          </box>
        )}
      </With>
    </box>
  );
}
