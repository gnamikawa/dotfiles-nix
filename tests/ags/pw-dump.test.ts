import { expect, test } from "vitest";

import {
  type PwDumpLauncher,
  spawnPwDump,
} from "../../assets/home/.config/ags/common/pw-dump";

test("turns off pw-dump's journald logging before spawning it, because libpipewire logs straight to journald and its races flooded ags.service's journal", () => {
  const calls: string[] = [];
  const launcher: PwDumpLauncher<string> = {
    setenv: (variable, value, overwrite) => {
      calls.push(`setenv ${variable}=${value} overwrite=${overwrite}`);
    },
    spawnv: (argv) => {
      calls.push(`spawnv ${argv.join(" ")}`);
      return "proc";
    },
  };

  const proc = spawnPwDump(launcher);

  expect(calls).toEqual([
    "setenv PIPEWIRE_LOG_SYSTEMD=false overwrite=true",
    "spawnv pw-dump -N",
  ]);
  expect(proc).toBe("proc");
});
