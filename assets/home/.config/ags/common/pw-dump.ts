export type PwDumpLauncher<P> = {
  setenv(variable: string, value: string, overwrite: boolean): void;
  spawnv(argv: string[]): P;
};

export function spawnPwDump<P>(launcher: PwDumpLauncher<P>): P {
  launcher.setenv("PIPEWIRE_LOG_SYSTEMD", "false", true);
  return launcher.spawnv(["pw-dump", "-N"]);
}
