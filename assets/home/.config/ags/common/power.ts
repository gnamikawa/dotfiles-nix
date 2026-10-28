import GLib from "gi://GLib";

const SYSTEMCTL = "/run/current-system/sw/bin/systemctl";

export const VERBS = [
  { icon: "moon", label: "Hibernate", command: `${SYSTEMCTL} hibernate` },
  { icon: "power", label: "Power off", command: `${SYSTEMCTL} poweroff` },
] as const;

export function powerVerbForKey(
  keyval: number,
  keys: { F11: number; F12: number },
): (typeof VERBS)[number] | undefined {
  if (keyval === keys.F11) return VERBS[0];
  if (keyval === keys.F12) return VERBS[1];
  return undefined;
}

export function run(command: string) {
  try {
    GLib.spawn_command_line_async(command);
  } catch (err) {
    console.error(`${command}: ${err}`);
  }
}
