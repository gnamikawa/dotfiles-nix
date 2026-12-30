import GLib from "gi://GLib?version=2.0";

function readProc(path: string): string {
  try {
    return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
  } catch {
    return "";
  }
}

function foregroundProgramOf(pid: string): number {
  const afterCommandName = readProc(`/proc/${pid}/stat`).split(")").at(-1)!;
  const [, , , , , foregroundGroup] = afterCommandName.trim().split(" ");
  return Number(foregroundGroup ?? -1);
}

export function terminalPlace(terminalPid: number): string | null {
  const children = readProc(
    `/proc/${terminalPid}/task/${terminalPid}/children`,
  );
  const foregrounds = children
    .split(" ")
    .filter((pid) => pid.trim() !== "")
    .map((pid) => foregroundProgramOf(pid.trim()))
    .filter((pid) => pid > 0);
  if (foregrounds.length !== 1) return null;
  try {
    const place = GLib.file_read_link(`/proc/${foregrounds[0]}/cwd`);
    const home = GLib.get_home_dir();
    const isInHome = place === home || place.startsWith(`${home}/`);
    return isInHome ? `~${place.slice(home.length)}` : place;
  } catch {
    return null;
  }
}
