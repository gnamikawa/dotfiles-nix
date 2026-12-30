import { beforeEach, describe, expect, test } from "vitest";
import { terminalPlace } from "../../assets/home/.config/ags/common/terminal-place";
import { fakeLinks, fakePseudoFiles } from "./stubs/gi/GLib";

const HELPER_WITHOUT_TERMINAL = "11 (kitten) S 10 1 1 0 -1 0";
const inTerminal = (foreground: number) =>
  `12 (my (odd) shell) S 10 12 12 34816 ${foreground} 0`;

beforeEach(() => {
  fakePseudoFiles.clear();
  fakeLinks.clear();
  fakePseudoFiles.set("/proc/10/task/10/children", "11 12 ");
  fakePseudoFiles.set("/proc/11/stat", HELPER_WITHOUT_TERMINAL);
  fakePseudoFiles.set("/proc/12/stat", inTerminal(20));
});

describe("where a terminal is", () => {
  test("is the folder of the program in front, because the shell that started it may be elsewhere", () => {
    fakeLinks.set("/proc/12/cwd", "/home/test");
    fakeLinks.set("/proc/20/cwd", "/home/test/src/project");
    expect(terminalPlace(10)).toBe("~/src/project");
  });

  test("keeps folders outside home whole, even one whose name starts the same", () => {
    fakeLinks.set("/proc/20/cwd", "/home/tester");
    expect(terminalPlace(10)).toBe("/home/tester");
  });

  test("is unknown for a terminal with several tabs, because the window's title does not say which one is shown", () => {
    fakePseudoFiles.set("/proc/10/task/10/children", "11 12 13 ");
    fakePseudoFiles.set("/proc/13/stat", inTerminal(21));
    expect(terminalPlace(10)).toBeNull();
  });

  test("is unknown when the program has just exited", () => {
    expect(terminalPlace(10)).toBeNull();
    fakePseudoFiles.clear();
    expect(terminalPlace(10)).toBeNull();
  });
});
