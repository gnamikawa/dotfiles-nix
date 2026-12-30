import { describe, expect, test, vi } from "vitest";

async function load() {
  vi.resetModules();
  const { advanceFakeClock } = await import("./stubs/gi/GLib.ts");
  const stack =
    await import("../../assets/home/.config/ags/common/notifications.ts");
  const sender = { expired: vi.fn(), dismissed: vi.fn() };
  const show = (
    id: number,
    summary: string,
    urgency: "low" | "normal" | "critical" = "normal",
    transient = false,
  ) =>
    stack.showNotification(
      { id, summary, body: "", urgency, arrivedAt: 0, transient },
      sender,
    );
  const remembered = () => stack.notificationHistory().map((m) => m.summary);
  const shown = () => stack.notificationStack().map((m) => m.summary);
  return { stack, sender, show, shown, remembered, advanceFakeClock };
}

describe("the notification stack", () => {
  test("grows upwards from the bottom like Neovim's messages, so a new message never moves the ones you are reading", async () => {
    const { show, shown } = await load();
    show(1, "first");
    show(2, "second");
    show(3, "third");
    expect(shown()).toEqual(["third", "second", "first"]);
  });

  test("lets each message leave on its own time and tells its app that it expired", async () => {
    const { stack, sender, show, shown, advanceFakeClock } = await load();
    show(1, "first");
    advanceFakeClock(stack.SHOWN_MS / 2);
    show(2, "second");
    advanceFakeClock(stack.SHOWN_MS / 2);
    expect(shown()).toEqual(["second"]);
    expect(sender.expired).toHaveBeenCalledExactlyOnceWith(1);
    advanceFakeClock(stack.SHOWN_MS / 2);
    expect(stack.notificationStackOpen()).toBe(false);
  });

  test("keeps a critical message until you dismiss it, because it may arrive while you are away", async () => {
    const { stack, sender, show, shown, advanceFakeClock } = await load();
    show(1, "disk failing", "critical");
    advanceFakeClock(stack.SHOWN_MS * 100);
    expect(shown()).toEqual(["disk failing"]);
    stack.dismissEveryNotification();
    expect(shown()).toEqual([]);
    expect(sender.dismissed).toHaveBeenCalledExactlyOnceWith(1);
  });

  test("updates a replaced message where it stands and gives it its full time again", async () => {
    const { stack, show, shown, advanceFakeClock } = await load();
    show(1, "copying 10%");
    show(2, "other");
    advanceFakeClock(stack.SHOWN_MS - 1);
    show(1, "copying 90%");
    expect(shown()).toEqual(["other", "copying 90%"]);
    advanceFakeClock(stack.SHOWN_MS - 1);
    expect(shown()).toEqual(["copying 90%"]);
  });

  test("shows only the newest messages of a burst, so it never covers the screen", async () => {
    const { stack, show, shown } = await load();
    for (let id = 1; id <= 50; id++) show(id, `message ${id}`);
    expect(shown()).toHaveLength(stack.MOST_SHOWN_AT_ONCE);
    expect(shown()[0]).toBe("message 50");
  });

  test("drops a message its app takes back, without answering the app", async () => {
    const { stack, sender, show, shown, advanceFakeClock } = await load();
    show(1, "calling");
    stack.removeNotification(1);
    advanceFakeClock(stack.SHOWN_MS);
    expect(shown()).toEqual([]);
    expect(sender.expired).not.toHaveBeenCalled();
    expect(sender.dismissed).not.toHaveBeenCalled();
  });
});

describe("the notification history", () => {
  test("keeps messages that expired or were dismissed, newest first, so you can read what you missed", async () => {
    const { stack, show, shown, remembered, advanceFakeClock } = await load();
    show(1, "expired");
    advanceFakeClock(stack.SHOWN_MS);
    show(2, "dismissed");
    stack.dismissNotification(2);
    expect(shown()).toEqual([]);
    expect(remembered()).toEqual(["dismissed", "expired"]);
  });

  test("holds one entry for a message that was updated, so a progress report does not fill it", async () => {
    const { show, remembered } = await load();
    show(1, "copying 10%");
    show(2, "other");
    show(1, "copying 90%");
    expect(remembered()).toEqual(["copying 90%", "other"]);
  });

  test("leaves out messages their app marks as passing, because the app asked not to have them kept", async () => {
    const { show, shown, remembered } = await load();
    show(1, "volume 40%", "normal", true);
    expect(shown()).toEqual(["volume 40%"]);
    expect(remembered()).toEqual([]);
  });

  test("forgets the oldest messages beyond its limit, so the shell does not grow all day", async () => {
    const { stack, show, remembered } = await load();
    for (let id = 1; id <= 200; id++) show(id, `message ${id}`);
    expect(remembered()).toHaveLength(stack.MOST_REMEMBERED);
    expect(remembered()[0]).toBe("message 200");
  });
});

describe("notification text", () => {
  test("loses the markup some apps send without asking, so no tags show up in the message", async () => {
    const { stack } = await load();
    expect(
      stack.withoutMarkup('<b>Tom &amp; Jerry</b><br/><a href="x">open</a>'),
    ).toBe("Tom & Jerry\nopen");
  });

  test("keeps angle brackets that are not markup, and decodes each entity only once", async () => {
    const { stack } = await load();
    expect(stack.withoutMarkup("a < b, Vec<Item>, &amp;lt;")).toBe(
      "a < b, Vec<Item>, &lt;",
    );
  });
});
