import { describe, expect, test } from "vitest";
import {
  windowIconName,
  windowLabel,
} from "../../assets/home/.config/ags/common/window-label";

const label = (appClass: string, title: string, place?: string) =>
  windowLabel({ class: appClass, title }, place ?? null, "genzo");

describe("a window's label", () => {
  test("leaves the app's name out, because the icon beside it already says it", () => {
    expect(label("com.discordapp.Discord", "@friend - Discord")).toEqual({
      name: "@friend",
      detail: "",
    });
  });

  test("puts the site apart from the page, so rows can be told apart by either", () => {
    expect(
      label("firefox", "Flat Lighting - YouTube — Mozilla Firefox"),
    ).toEqual({ name: "Flat Lighting", detail: "YouTube" });
  });

  test("drops the unread count and the invisible sound tag, because neither names the page", () => {
    const tagged = "(1183) YouTube\u2064\u2062\u2061\u2064 — Mozilla Firefox";
    expect(label("firefox", tagged)).toEqual({ name: "YouTube", detail: "" });
  });

  test("says which folder a terminal is in, because its title rarely does", () => {
    const place = "~/repositories/dotfiles-nix";
    expect(label("kitty", "nvim .", place)).toEqual({
      name: "nvim .",
      detail: place,
    });
  });

  test("calls a terminal showing only a path a shell, because a bare ~ means nothing", () => {
    expect(label("kitty", "~", "~")).toEqual({ name: "Shell", detail: "~" });
    expect(label("kitty", "~/src")).toEqual({ name: "Shell", detail: "~/src" });
  });

  test("does not repeat the folder a file manager puts in its title", () => {
    expect(label("kitty", "Yazi: src", "~/src")).toEqual({
      name: "Yazi",
      detail: "~/src",
    });
    expect(label("kitty", "Yazi: genzo", "~")).toEqual({
      name: "Yazi",
      detail: "~",
    });
  });

  test("names a pip after its video", () => {
    expect(
      label("firefox", "Picture-in-Picture — (3) Cooking - YouTube"),
    ).toEqual({ name: "Cooking", detail: "YouTube" });
    expect(label("firefox", "Picture-in-Picture").name).toBe(
      "Picture-in-Picture",
    );
  });

  test("is never empty", () => {
    expect(label("mpv", "").name).toBe("mpv");
    expect(label("", "").name).toBe("Untitled window");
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
