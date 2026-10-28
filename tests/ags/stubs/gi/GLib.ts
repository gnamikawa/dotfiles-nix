export const FAKE_CONFIG_DIR = "/fake/config";

type Timer = { dueAt: number; interval: number; callback: () => boolean };

let now = 0;
let nextTimerId = 1;
const timers = new Map<number, Timer>();

export const spawnedCommandLines: string[] = [];
export const failingCommandLines = new Set<string>();

export function advanceFakeClock(ms: number) {
  now += ms;
  for (const [id, timer] of [...timers].sort(
    (a, b) => a[1].dueAt - b[1].dueAt,
  )) {
    if (timer.dueAt > now) continue;
    timers.delete(id);
    if (timer.callback()) {
      timers.set(id, { ...timer, dueAt: now + timer.interval });
    }
  }
}

export function pendingTimerCount() {
  return timers.size;
}

export default {
  PRIORITY_DEFAULT: 0,
  SOURCE_REMOVE: false,
  SOURCE_CONTINUE: true,
  get_user_config_dir: () => FAKE_CONFIG_DIR,
  timeout_add: (_priority: number, ms: number, callback: () => boolean) => {
    const id = nextTimerId++;
    timers.set(id, { dueAt: now + ms, interval: ms, callback });
    return id;
  },
  source_remove: (id: number) => timers.delete(id),
  spawn_command_line_async: (commandLine: string) => {
    if (failingCommandLines.has(commandLine)) {
      throw new Error("spawn failed");
    }
    spawnedCommandLines.push(commandLine);
    return true;
  },
};
