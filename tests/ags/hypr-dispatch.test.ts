import { beforeEach, describe, expect, test } from "vitest";

import {
  execCmd,
  focusWindow,
  sendBatch,
} from "../../assets/home/.config/ags/common/hypr-dispatch.ts";
import Gio, { spawnedSubprocesses, subprocessExits } from "./stubs/gi/Gio.ts";

beforeEach(() => {
  spawnedSubprocesses.length = 0;
});

describe("sendBatch", () => {
  test("sends every dispatch in one hyprctl --batch call, because separate calls run concurrently and lose their order", () => {
    sendBatch(["first()", "second()"]);
    expect(spawnedSubprocesses).toHaveLength(1);
    expect(spawnedSubprocesses[0]?.argv).toEqual([
      "hyprctl",
      "--batch",
      "dispatch first() ; dispatch second()",
    ]);
  });

  test("silences hyprctl's ok lines, because they would flood ags.service's journal on every keypress", () => {
    sendBatch(["first()"]);
    expect(spawnedSubprocesses[0]?.flags).toBe(
      Gio.SubprocessFlags.STDOUT_SILENCE,
    );
  });

  test("starts a batch only once the one before has exited, because a quick Alt press otherwise leaves pips unfocusable when the undo overtakes the dimming", () => {
    subprocessExits.held = [];
    sendBatch(["dim()"]);
    sendBatch(["undo()"]);
    expect(spawnedSubprocesses.map((s) => s.argv[2])).toEqual([
      "dispatch dim()",
    ]);
    const [firstExits] = subprocessExits.held;
    subprocessExits.held = null;
    firstExits?.();
    expect(spawnedSubprocesses.map((s) => s.argv[2])).toEqual([
      "dispatch dim()",
      "dispatch undo()",
    ]);
  });

  test("spawns nothing for an empty batch", () => {
    sendBatch([]);
    expect(spawnedSubprocesses).toEqual([]);
  });
});

describe("focusWindow", () => {
  test("clears no_focus in the same batch before focusing, because the Alt-hold dimmer may have set it and Hyprland ignores focus to such a window", () => {
    focusWindow("0xabc");
    expect(spawnedSubprocesses[0]?.argv[2]).toBe(
      'dispatch hl.dsp.window.set_prop({ window = "address:0xabc", prop = "no_focus", value = "false" }) ; dispatch hl.dsp.focus({ window = "address:0xabc" })',
    );
  });
});

describe("execCmd", () => {
  test("passes the command as a Lua raw string in argv, so quotes reach the compositor unescaped", () => {
    execCmd(`notify-send "a 'quoted' title"`);
    expect(spawnedSubprocesses[0]?.argv).toEqual([
      "hyprctl",
      "dispatch",
      `hl.dsp.exec_cmd([[notify-send "a 'quoted' title"]])`,
    ]);
  });
});
