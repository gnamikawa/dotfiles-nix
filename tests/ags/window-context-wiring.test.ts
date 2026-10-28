import { describe, expect, test, vi } from "vitest";

import {
  type EventCoordinator,
  subscribeWindowEvents,
} from "../../assets/home/.config/ags/common/event-coordinator";

describe("window event routing", () => {
  test("refreshes focus immediately and debounces only v2 title events, because Hyprland also sends equivalent v1 title and active-window events", () => {
    let focusedClientCallback!: () => void;
    let eventCallback!: (name: string) => void;
    const disconnectFocusedClient = vi.fn();
    const disconnectEvent = vi.fn();
    const events = {
      subscribeFocusedClient: (callback: () => void) => {
        focusedClientCallback = callback;
        return disconnectFocusedClient;
      },
      subscribeEvent: (callback: (name: string) => void) => {
        eventCallback = callback;
        return disconnectEvent;
      },
    };
    const coordinator: EventCoordinator = {
      requestImmediate: vi.fn(),
      requestDebounced: vi.fn(),
      dispose: vi.fn(),
    };

    const disconnect = subscribeWindowEvents(events, coordinator);
    focusedClientCallback();
    eventCallback("windowtitlev2");
    eventCallback("windowtitle");
    eventCallback("activewindow");
    eventCallback("activewindowv2");

    expect(coordinator.requestImmediate).toHaveBeenCalledOnce();
    expect(coordinator.requestDebounced).toHaveBeenCalledOnce();

    disconnect();
    expect(disconnectFocusedClient).toHaveBeenCalledOnce();
    expect(disconnectEvent).toHaveBeenCalledOnce();
  });
});
