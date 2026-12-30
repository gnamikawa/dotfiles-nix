import AstalNotifd from "gi://AstalNotifd";
import {
  removeNotification,
  showNotification,
  type Urgency,
  withoutMarkup,
} from "../../common/notifications";

function urgencyOf(notification: AstalNotifd.Notification): Urgency {
  switch (notification.urgency) {
    case AstalNotifd.Urgency.LOW:
      return "low";
    case AstalNotifd.Urgency.CRITICAL:
      return "critical";
    default:
      return "normal";
  }
}

export function startNotifications(): void {
  const notifd = AstalNotifd.get_default();

  const forgetWhatThePreviousShellLeft = () => {
    for (const { id } of [...notifd.get_notifications()]) {
      notifd.get_notification(id)?.dismiss();
    }
  };
  forgetWhatThePreviousShellLeft();

  const sender = {
    expired: (id: number) => notifd.get_notification(id)?.expire(),
    dismissed: (id: number) => notifd.get_notification(id)?.dismiss(),
  };

  notifd.connect("notified", (_notifd, id) => {
    const notification = notifd.get_notification(id);
    if (!notification) return;
    const message = {
      id,
      summary: withoutMarkup(notification.summary),
      body: withoutMarkup(notification.body),
      urgency: urgencyOf(notification),
      arrivedAt: notification.time,
      transient: notification.transient,
    };
    showNotification(message, sender);
  });
  notifd.connect("resolved", (_notifd, id) => removeNotification(id));
}
