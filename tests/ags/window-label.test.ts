import { describe, expect, test } from "vitest";
import {
  windowIconName,
  windowLabel,
} from "../../assets/home/.config/ags/common/window-label";

const label = (appClass: string, title: string) =>
  windowLabel({ class: appClass, title });

describe("a window's one-line label", () => {
  test("leaves the app's name out, because the icon beside it already says it", () => {
    expect(label("firefox", "Flat Lighting - YouTube — Mozilla Firefox")).toBe(
      "Flat Lighting - YouTube",
    );
    expect(label("com.discordapp.Discord", "@friend - Discord")).toBe(
      "@friend",
    );
  });

  test("keeps a title that ends in something other than the app's name", () => {
    expect(label("kitty", "notes - draft")).toBe("notes - draft");
  });

  test("drops the unread count and the invisible sound tag, because neither names the page", () => {
    const tagged = "(1183) YouTube\u2064\u2062\u2061\u2064 — Mozilla Firefox";
    expect(label("firefox", tagged)).toBe("YouTube");
  });

  test("says a terminal showing only a path is a shell, because a bare ~ means nothing", () => {
    expect(label("kitty", "~")).toBe("Shell in ~");
    expect(label("kitty", "nvim .")).toBe("nvim .");
  });

  test("names a pip after its video", () => {
    expect(label("firefox", "Picture-in-Picture — (3) Cooking - YouTube")).toBe(
      "Cooking - YouTube",
    );
    expect(label("firefox", "Picture-in-Picture")).toBe("Picture-in-Picture");
  });

  test("is never empty", () => {
    expect(label("mpv", "")).toBe("mpv");
    expect(label("", "")).toBe("Untitled window");
  });
});

describe("a window's icon", () => {
  test("tries the class as written before lower case, because Flatpak icons keep their capitals", () => {
    const installed = ["com.discordapp.Discord", "blender"];
    const icon = (appClass: string) =>
      windowIconName(appClass, (name) => installed.includes(name));
    expect(icon("com.discordapp.Discord")).toBe("com.discordapp.Discord");
    expect(icon("Blender")).toBe("blender");
    expect(icon("unknown")).toBe("application-x-executable");
  });
});
