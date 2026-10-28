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

const idleQueue: Array<() => boolean> = [];

export function runIdleCallbacks() {
  for (const callback of idleQueue.splice(0)) callback();
}

export const fakeKeyFiles = new Map<string, Record<string, string>>();
export const fakePseudoFiles = new Map<string, string>();
export const fakeLinks = new Map<string, string>();
export const fakeDirectories = new Map<string, string[]>();
export const readPaths: string[] = [];

class KeyFile {
  private entries: Record<string, string> = {};
  load_from_file(path: string) {
    const entries = fakeKeyFiles.get(path);
    if (!entries) throw new Error(`no such file: ${path}`);
    this.entries = entries;
    return true;
  }
  get_string(group: string, key: string) {
    const value = this.entries[`${group}/${key}`];
    if (value === undefined) throw new Error(`no ${group}/${key}`);
    return value;
  }
}

export default {
  KeyFile,
  get_host_name: () => "test-host",
  get_home_dir: () => "/home/test",
  build_filenamev: (parts: string[]) => parts.join("/"),
  file_get_contents: (path: string) => {
    readPaths.push(path);
    const contents = fakePseudoFiles.get(path);
    if (contents === undefined) throw new Error(`no such file: ${path}`);
    return [true, new TextEncoder().encode(contents)];
  },
  file_read_link: (path: string) => {
    readPaths.push(path);
    const target = fakeLinks.get(path);
    if (target === undefined) throw new Error(`no such link: ${path}`);
    return target;
  },
  Dir: {
    open: (path: string) => {
      readPaths.push(path);
      const names = fakeDirectories.get(path);
      if (names === undefined) throw new Error(`no such directory: ${path}`);
      const remaining = [...names];
      return { read_name: () => remaining.shift() ?? null };
    },
  },
  KeyFileFlags: { NONE: 0 },
  PRIORITY_DEFAULT_IDLE: 200,
  idle_add: (_priority: number, callback: () => boolean) => {
    idleQueue.push(callback);
    return idleQueue.length;
  },
  shell_parse_argv: (commandLine: string) => [true, commandLine.split(" ")],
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
