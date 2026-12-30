import { describe, expect, test } from "vitest";

import {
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
} from "../../assets/home/.config/ags/common/hypr-dispatch-builders.ts";

describe("window selectors", () => {
  test("address a window as address:0x…", () => {
    expect(buildFocus("0xdeadbeef")).toBe(
      'hl.dsp.focus({ window = "address:0xdeadbeef" })',
    );
  });

  test("add the 0x prefix when Astal hands back bare hex, because Hyprland silently ignores a selector without it", () => {
    expect(buildFocus("deadbeef")).toBe(
      'hl.dsp.focus({ window = "address:0xdeadbeef" })',
    );
  });
});

describe("floating and pinning", () => {
  test("set floating explicitly on or off, never toggle, because Astal's cached floating state lags behind and a guarded toggle was dropped", () => {
    expect(buildSetFloating("0xa", true)).toBe(
      'hl.dsp.window.float({ window = "address:0xa", action = "on" })',
    );
    expect(buildSetFloating("0xa", false)).toBe(
      'hl.dsp.window.float({ window = "address:0xa", action = "off" })',
    );
  });

  test("set pinning explicitly on or off, for the same reason", () => {
    expect(buildSetPinned("0xa", true)).toContain('action = "on"');
    expect(buildSetPinned("0xa", false)).toContain('action = "off"');
  });
});

describe("fullscreen", () => {
  test("names the fullscreen mode, because set without a mode means maximized, which the PiP window rule blocks", () => {
    expect(buildSetFullscreen("0xa", true)).toBe(
      'hl.dsp.window.fullscreen({ window = "address:0xa", action = "set", mode = "fullscreen" })',
    );
  });

  test("unsets fullscreen to restore whatever pose the window held before", () => {
    expect(buildSetFullscreen("0xa", false)).toBe(
      'hl.dsp.window.fullscreen({ window = "address:0xa", action = "unset" })',
    );
  });
});

describe("placement", () => {
  test("moves a window to global coordinates with relative = false stated, so a changed Hyprland default cannot invert it", () => {
    expect(buildMoveWindowExact("0xa", 10, 20)).toBe(
      'hl.dsp.window.move({ window = "address:0xa", x = 10, y = 20, relative = false })',
    );
  });

  test("passes width as x and height as y, because those are Hyprland's names for them", () => {
    expect(buildResizeWindow("0xa", 640, 360)).toBe(
      'hl.dsp.window.resize({ window = "address:0xa", x = 640, y = 360 })',
    );
  });

  test("moves a window to another workspace silently, so the active workspace stays put", () => {
    expect(buildMoveWindowToWorkspaceSilent("0xa", 7)).toBe(
      'hl.dsp.window.move({ window = "address:0xa", workspace = 7, follow = false })',
    );
  });

  test("warps the cursor to a pixel", () => {
    expect(buildMoveCursor(5, 6)).toBe("hl.dsp.cursor.move({ x = 5, y = 6 })");
  });

  test("passes a window property's value through as a string, because Hyprland parses it per property", () => {
    expect(buildSetProp("0xa", "opacity", "0.5")).toBe(
      'hl.dsp.window.set_prop({ window = "address:0xa", prop = "opacity", value = "0.5" })',
    );
  });
});

describe("the restore tail", () => {
  test("is empty when nothing was focused and the cursor was unknown", () => {
    expect(buildRestoreTail(null, null)).toEqual([]);
  });

  test("clears no_focus before focusing, because the floating dimmer may have set it and Hyprland will not focus such a window", () => {
    expect(buildRestoreTail("0xdeadbeef", null)).toEqual([
      'hl.dsp.window.set_prop({ window = "address:0xdeadbeef", prop = "no_focus", value = "false" })',
      'hl.dsp.focus({ window = "address:0xdeadbeef" })',
    ]);
  });

  test("warps the cursor back last, because a silent move to another monitor still warps the cursor and focus onto the moved window", () => {
    const tail = buildRestoreTail("0xabcd", { x: 500, y: 600 });
    expect(tail).toHaveLength(3);
    expect(tail[1]).toBe('hl.dsp.focus({ window = "address:0xabcd" })');
    expect(tail[2]).toBe("hl.dsp.cursor.move({ x = 500, y = 600 })");
  });

  test("restores only the cursor when nothing was focused", () => {
    expect(buildRestoreTail(null, { x: 100, y: 200 })).toEqual([
      "hl.dsp.cursor.move({ x = 100, y = 200 })",
    ]);
  });
});
