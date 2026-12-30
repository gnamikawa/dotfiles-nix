type Handler = (...args: unknown[]) => void;

export const fakeHyprland = {
  monitors: [] as unknown[],
  clients: [] as unknown[],
  focusedMonitor: null as unknown,
  cursor_position: null as { x: number; y: number } | null,
  focusedClient: null as unknown,
  handlers: new Map<string, Handler[]>(),
  liveClients: [] as unknown[],
  version: {} as unknown,
  message(question?: string) {
    if (question === "j/version") return JSON.stringify(this.version);
    return JSON.stringify(this.liveClients);
  },
  asked: [] as string[],
  message_async(
    question: string,
    callback: (source: unknown, result: string) => void,
  ) {
    this.asked.push(question);
    queueMicrotask(() => callback(this, JSON.stringify(this.activeWindow)));
  },
  message_finish: (result: string) => result,
  activeWindow: {} as unknown,
  get cursorPosition() {
    return this.cursor_position;
  },
  get_clients() {
    return this.clients;
  },
  get_monitors() {
    return this.monitors;
  },
  disconnect() {},
  get_focused_client() {
    return this.focusedClient;
  },
  connect(signal: string, handler: Handler) {
    this.handlers.set(signal, [...(this.handlers.get(signal) ?? []), handler]);
    return 0;
  },
  emit(signal: string, ...args: unknown[]) {
    for (const handler of this.handlers.get(signal) ?? [])
      handler(this, ...args);
  },
};

export function resetFakeHyprland() {
  fakeHyprland.monitors = [];
  fakeHyprland.clients = [];
  fakeHyprland.liveClients = [];
  fakeHyprland.asked = [];
  fakeHyprland.version = {};
  fakeHyprland.activeWindow = {};
  fakeHyprland.focusedMonitor = null;
  fakeHyprland.cursor_position = null;
  fakeHyprland.focusedClient = null;
  fakeHyprland.handlers = new Map();
}

export default {
  get_default: () => fakeHyprland,
  Fullscreen: { NONE: 0, MAXIMIZED: 1, FULLSCREEN: 2 },
};
