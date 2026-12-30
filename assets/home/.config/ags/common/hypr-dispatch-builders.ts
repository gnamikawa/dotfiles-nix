function windowSelector(address: string): string {
  const normalised = address.startsWith("0x") ? address : `0x${address}`;
  return `"address:${normalised}"`;
}

export function buildSetFloating(address: string, floating: boolean): string {
  const action = floating ? "on" : "off";
  return `hl.dsp.window.float({ window = ${windowSelector(address)}, action = "${action}" })`;
}

export function buildSetPinned(address: string, pinned: boolean): string {
  const action = pinned ? "on" : "off";
  return `hl.dsp.window.pin({ window = ${windowSelector(address)}, action = "${action}" })`;
}

export function buildRestoreTail(
  focusedAddress: string | null,
  cursor: { x: number; y: number } | null,
): string[] {
  const tail: string[] = [];
  if (focusedAddress !== null) {
    tail.push(buildSetProp(focusedAddress, "no_focus", "false"));
    tail.push(buildFocus(focusedAddress));
  }
  if (cursor !== null) {
    tail.push(buildMoveCursor(cursor.x, cursor.y));
  }
  return tail;
}

export function buildFocus(address: string): string {
  return `hl.dsp.focus({ window = ${windowSelector(address)} })`;
}

export function buildSetFullscreen(address: string, on: boolean): string {
  if (on) {
    return `hl.dsp.window.fullscreen({ window = ${windowSelector(address)}, action = "set", mode = "fullscreen" })`;
  }
  return `hl.dsp.window.fullscreen({ window = ${windowSelector(address)}, action = "unset" })`;
}

export function buildMoveWindowExact(
  address: string,
  x: number,
  y: number,
): string {
  return `hl.dsp.window.move({ window = ${windowSelector(address)}, x = ${x}, y = ${y}, relative = false })`;
}

export function buildResizeWindow(
  address: string,
  width: number,
  height: number,
): string {
  return `hl.dsp.window.resize({ window = ${windowSelector(address)}, x = ${width}, y = ${height} })`;
}

export function buildMoveCursor(x: number, y: number): string {
  return `hl.dsp.cursor.move({ x = ${x}, y = ${y} })`;
}

export function buildSetProp(
  address: string,
  prop: string,
  value: string,
): string {
  return `hl.dsp.window.set_prop({ window = ${windowSelector(address)}, prop = "${prop}", value = "${value}" })`;
}

export function buildMoveWindowToWorkspaceSilent(
  address: string,
  workspace: number | string,
): string {
  return `hl.dsp.window.move({ window = ${windowSelector(address)}, workspace = ${JSON.stringify(workspace)}, follow = false })`;
}
