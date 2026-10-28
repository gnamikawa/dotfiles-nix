export const spawnedSubprocesses: { argv: string[]; flags: number }[] = [];
export const fakeFiles = new Map<string, string>();

const SubprocessFlags = {
  NONE: 0,
  STDOUT_PIPE: 1,
  STDOUT_SILENCE: 2,
  STDERR_PIPE: 4,
  STDERR_SILENCE: 8,
};

export default {
  SubprocessFlags,
  Subprocess: {
    new: (argv: string[], flags: number) => {
      spawnedSubprocesses.push({ argv, flags });
      return {};
    },
  },
  File: {
    new_for_path: (path: string) => ({
      query_exists: () => fakeFiles.has(path),
      load_contents: () => [
        true,
        new TextEncoder().encode(fakeFiles.get(path) ?? ""),
      ],
    }),
  },
};
