export const spawnedSubprocesses: { argv: string[]; flags: number }[] = [];
export const subprocessExits: { held: (() => void)[] | null } = { held: null };
export const fakeFiles = new Map<string, string>();
export const fakeCommandOutput = new Map<string, string>();

const SubprocessFlags = {
  NONE: 0,
  STDOUT_PIPE: 1,
  STDOUT_SILENCE: 2,
  STDERR_PIPE: 4,
  STDERR_SILENCE: 8,
};

function fakeFile(path: string) {
  return {
    path,
    query_exists: () => fakeFiles.has(path),
    load_contents: () => [
      true,
      new TextEncoder().encode(fakeFiles.get(path) ?? ""),
    ],
  };
}

export const launcherEnvironment = new Map<string, string>();

class SubprocessLauncher {
  private readonly flags: number;
  constructor(options: { flags: number }) {
    this.flags = options.flags;
  }
  setenv(variable: string, value: string) {
    launcherEnvironment.set(variable, value);
  }
  spawnv(argv: string[]) {
    return Subprocess.new(argv, this.flags);
  }
}

const Subprocess = {
  new: (argv: string[], flags: number) => {
    spawnedSubprocesses.push({ argv, flags });
    const stdout = fakeCommandOutput.get(argv.join(" ")) ?? "";
    const self = {
      communicate_utf8_async: (
        _input: unknown,
        _cancellable: unknown,
        callback: (source: unknown, result: unknown) => void,
      ) => queueMicrotask(() => callback(self, null)),
      communicate_utf8_finish: () => [true, stdout, ""],
      wait_async: (_cancellable: unknown, callback: () => void) => {
        if (subprocessExits.held) subprocessExits.held.push(callback);
        else callback();
      },
    };
    return self;
  },
};

export default {
  SubprocessFlags,
  SubprocessLauncher,
  Subprocess,
  File: { new_for_path: fakeFile },
  FileIcon: { new: (file: { path: string }) => ({ iconPath: file.path }) },
};
