import Gio from "gi://Gio?version=2.0";
import { buildFocus, buildSetProp } from "./hypr-dispatch-builders";

export {
  buildFocus,
  buildMoveCursor,
  buildMoveWindowExact,
  buildMoveWindowToWorkspaceSilent,
  buildResizeWindow,
  buildRestoreTail,
  buildSetFloating,
  buildSetFullscreen,
  buildSetPinned,
  buildSetProp,
} from "./hypr-dispatch-builders";

function send(luaCall: string): void {
  Gio.Subprocess.new(
    ["hyprctl", "dispatch", luaCall],
    Gio.SubprocessFlags.STDOUT_SILENCE,
  );
}

export function sendBatch(luaCalls: string[]): void {
  if (luaCalls.length === 0) return;
  const joined = luaCalls.map((c) => `dispatch ${c}`).join(" ; ");
  Gio.Subprocess.new(
    ["hyprctl", "--batch", joined],
    Gio.SubprocessFlags.STDOUT_SILENCE,
  );
}

export function focusWindow(address: string): void {
  sendBatch([buildSetProp(address, "no_focus", "false"), buildFocus(address)]);
}

export function execCmd(cmd: string): void {
  send(`hl.dsp.exec_cmd([[${cmd}]])`);
}
