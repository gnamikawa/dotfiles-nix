import Gio from "gi://Gio?version=2.0";
import { buildRestoreTail } from "./hypr-dispatch-builders";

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

const waiting: string[][] = [];
let running = false;

function runNextInOrder(): void {
  const args = waiting.shift();
  running = args !== undefined;
  if (!args) return;
  try {
    const hyprctl = Gio.Subprocess.new(
      ["hyprctl", ...args],
      Gio.SubprocessFlags.STDOUT_SILENCE,
    );
    hyprctl.wait_async(null, runNextInOrder);
  } catch (error) {
    console.error(`hyprctl ${args.join(" ")}: ${error}`);
    runNextInOrder();
  }
}

function runInOrder(args: string[]): void {
  waiting.push(args);
  if (!running) runNextInOrder();
}

export function sendBatch(luaCalls: string[]): void {
  if (luaCalls.length === 0) return;
  const joined = luaCalls.map((c) => `dispatch ${c}`).join(" ; ");
  runInOrder(["--batch", joined]);
}

export function focusWindow(address: string): void {
  sendBatch(buildRestoreTail(address, null));
}

export function focusWindowKeepingCursor(
  address: string,
  cursor: { x: number; y: number } | null,
): void {
  sendBatch(buildRestoreTail(address, cursor));
}

export function execCmd(cmd: string): void {
  runInOrder(["dispatch", `hl.dsp.exec_cmd([[${cmd}]])`]);
}
