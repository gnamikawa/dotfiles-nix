export const spawnedSubprocesses: { argv: string[]; flags: number }[] = [];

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
};
