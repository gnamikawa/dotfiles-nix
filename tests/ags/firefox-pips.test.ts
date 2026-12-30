import { beforeEach, describe, expect, test, vi } from "vitest";
import { parkingMoves } from "../../assets/home/.config/ags/services/firefox-pips/parking";

const askFirefox = vi.fn();
vi.mock(
  "../../assets/home/.config/ags/services/firefox-pips/ask-firefox",
  () => ({ askFirefox }),
);

const browser = (address: string, title: string, workspace: object) => ({
  address,
  title,
  workspace,
  pid: 7,
  initialClass: "firefox",
  initialTitle: "Mozilla Firefox",
});
const pip = {
  ...browser("pip", "Picture-in-Picture — Film", { id: 1, name: "1" }),
  initialTitle: "Picture-in-Picture",
};
const PARKED = { id: -98, name: "special:_hidden" };

async function start(clients: unknown[], answers: unknown[]) {
  vi.resetModules();
  const glib = await import("./stubs/gi/GLib.ts");
  const gio = await import("./stubs/gi/Gio.ts");
  const { fakeHyprland, resetFakeHyprland } =
    await import("./stubs/gi/AstalHyprland.ts");
  resetFakeHyprland();
  gio.spawnedSubprocesses.length = 0;
  fakeHyprland.clients = clients;
  Object.assign(fakeHyprland, { focusedWorkspace: { id: 4 } });
  askFirefox.mockResolvedValue(answers);
  const service =
    await import("../../assets/home/.config/ags/services/firefox-pips");
  service.startFirefoxPips();
  return {
    service,
    hyprland: fakeHyprland,
    settle: async () => {
      glib.advanceFakeClock(400);
      await new Promise((resolve) => setTimeout(resolve));
    },
    sent: () => gio.spawnedSubprocesses.map((s) => s.argv[2]).join("\n"),
  };
}

beforeEach(() => {
  askFirefox.mockReset();
});

describe("a Firefox window left with nothing but popped-out videos", () => {
  const film = browser("film", "Film — Mozilla Firefox", { id: 2, name: "2" });
  const onlyVideos = [{ title: film.title, onlyPoppedOutVideos: true }];

  test("moves to the hidden workspace once its pip opens", async () => {
    const { hyprland, settle, sent } = await start([film, pip], onlyVideos);
    hyprland.emit("client-added", pip);
    await settle();
    expect(sent()).toContain(
      'address:0xfilm", workspace = "special:_hidden", follow = false',
    );
  });

  test("returns to the workspace it came from when its pip closes", async () => {
    const running = await start([film, pip], onlyVideos);
    running.hyprland.emit("client-added", pip);
    await running.settle();
    running.hyprland.clients = [{ ...film, workspace: PARKED }];
    askFirefox.mockResolvedValue([
      { title: film.title, onlyPoppedOutVideos: false },
    ]);
    running.hyprland.emit("client-removed", "pip");
    await running.settle();
    expect(running.sent()).toContain('address:0xfilm", workspace = 2');
  });

  test.each([
    ["the window you are in", "editor"],
    ["the returning window, if you asked for its tab", "film"],
  ])(
    "returns without taking the focus from %s, because Hyprland drops the focus when a window joins the workspace",
    async (_whose, focused) => {
      const { hyprland, settle, sent } = await start(
        [{ ...film, workspace: PARKED }],
        [{ title: film.title, onlyPoppedOutVideos: false }],
      );
      hyprland.focusedClient = { address: focused };
      hyprland.emit("client-removed", "pip");
      await settle();
      expect(sent()).toMatch(
        new RegExp(`window\\.move.*hl\\.dsp\\.focus\\(.*0x${focused}`),
      );
    },
  );

  test("returns to the workspace in front when the shell was restarted meanwhile and forgot where it came from", async () => {
    const { hyprland, settle, sent } = await start(
      [{ ...film, workspace: PARKED }],
      [{ title: film.title, onlyPoppedOutVideos: false }],
    );
    hyprland.emit("client-removed", "pip");
    await settle();
    expect(sent()).toContain('address:0xfilm", workspace = 4');
  });

  test("is looked at again when its title changes, because a link opened from another app lands in it", async () => {
    const { hyprland, settle } = await start(
      [{ ...film, workspace: PARKED }],
      onlyVideos,
    );
    hyprland.emit("event", "windowtitlev2", "film,Inbox");
    await settle();
    expect(askFirefox).toHaveBeenCalledWith(7, "windows");
  });
});

describe("pressing the key again while videos are still loading", () => {
  test("asks again, so tabs you select meanwhile are not ignored", async () => {
    const tab = browser("a", "Film", { id: 1, name: "1" });
    const { service } = await start([tab], []);
    askFirefox.mockReturnValue(new Promise(() => {}));
    void service.popOutEveryVideo();
    void service.popOutEveryVideo();
    expect(askFirefox).toHaveBeenCalledTimes(2);
  });
});

describe("Firefox is left alone", () => {
  test("while no video is popped out", async () => {
    const tab = browser("a", "Inbox", { id: 1, name: "1" });
    const { hyprland, settle } = await start([tab], []);
    hyprland.emit("client-removed", "elsewhere");
    await settle();
    expect(askFirefox).not.toHaveBeenCalled();
  });

  test("when it does not answer, so a crash hides nothing", () => {
    const windows = [{ address: "a", title: "Film", parked: false }];
    expect(parkingMoves(windows, [])).toEqual({ park: [], bringBack: [] });
  });

  test("when two windows share a title but only one is done with, because hiding the wrong one is worse", () => {
    const windows = ["a", "b"].map((address) => ({
      address,
      title: "Film",
      parked: false,
    }));
    const reported = [true, false].map((onlyPoppedOutVideos) => ({
      title: "Film",
      onlyPoppedOutVideos,
    }));
    expect(parkingMoves(windows, reported).park).toEqual([]);
  });
});
