export type EventCoordinator = {
  requestImmediate: () => void;
  requestDebounced: () => void;
  dispose: () => void;
};

export type EventCoordinatorOptions = {
  delayMs: number;
  run: () => void | Promise<void>;
  schedule: (delayMs: number, callback: () => void) => number;
  cancel: (id: number) => void;
};

export type WindowEventSubscriptions = {
  subscribeFocusedClient: (callback: () => void) => () => void;
  subscribeEvent: (callback: (name: string) => void) => () => void;
};

export function createEventCoordinator(
  options: EventCoordinatorOptions,
): EventCoordinator {
  let disposed = false;
  let running = false;
  let pending: "none" | "immediate" | "debounced" = "none";
  let timerId: number | null = null;

  function finishAndRunPendingFollowUp() {
    running = false;
    if (disposed || pending === "none") return;
    if (pending === "immediate" || timerId == null) {
      pending = "none";
      start();
    }
  }

  function start() {
    if (disposed) return;
    running = true;
    let result: void | Promise<void>;
    try {
      result = options.run();
    } catch {
      finishAndRunPendingFollowUp();
      return;
    }
    Promise.resolve(result).then(
      finishAndRunPendingFollowUp,
      finishAndRunPendingFollowUp,
    );
  }

  function requestImmediate() {
    if (disposed) return;
    if (timerId != null) {
      options.cancel(timerId);
      timerId = null;
    }
    if (running) {
      pending = "immediate";
      return;
    }
    pending = "none";
    start();
  }

  function requestDebounced() {
    if (disposed) return;
    if (pending === "immediate") return;
    if (timerId != null) options.cancel(timerId);
    pending = "debounced";
    timerId = options.schedule(options.delayMs, () => {
      timerId = null;
      if (running) return;
      pending = "none";
      start();
    });
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    pending = "none";
    if (timerId != null) {
      options.cancel(timerId);
      timerId = null;
    }
  }

  return { requestImmediate, requestDebounced, dispose };
}

export function subscribeWindowEvents(
  events: WindowEventSubscriptions,
  coordinator: EventCoordinator,
): () => void {
  const disconnectFocusedClient = events.subscribeFocusedClient(() =>
    coordinator.requestImmediate(),
  );
  const disconnectEvent = events.subscribeEvent((name) => {
    if (name === "windowtitlev2") coordinator.requestDebounced();
  });

  return () => {
    disconnectFocusedClient();
    disconnectEvent();
  };
}
