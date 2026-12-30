import re
import sys

from marionette import firefox_chrome

firefox, media_directory = sys.argv[1:]

OPEN_TABS_AND_POP_THEM_OUT = """
const [mediaDirectory, done] = arguments;
(async () => {
  const window = Services.wm.getMostRecentWindow("navigator:browser");
  const { gBrowser } = window;
  const until = async (what, ready) => {
    for (let i = 0; i < 100; i++) {
      if (ready()) return;
      await new Promise(resolve => window.setTimeout(resolve, 100));
    }
    throw new Error("timed out waiting for " + what);
  };
  const pips = () => [...Services.wm.getEnumerator("Toolkit:PictureInPicture")];
  const titles = () => pips().map(pip => pip.document.title).sort();
  const allTitled = () => titles().every(title => /video\\u2064.+\\u2064$/.test(title));

  for (const name of ["First", "Second"]) {
    const tab = gBrowser.addTrustedTab(`${mediaDirectory}/${name}-video.html`);
    gBrowser.selectedTab = tab;
    const browser = tab.linkedBrowser;
    await until(`${name} to load`, () => browser.contentTitle.startsWith(`${name} video`));
    await new Promise(resolve => window.setTimeout(resolve, 1000));
    const before = pips().length;
    browser.browsingContext.currentWindowGlobal
      .getActor("PictureInPictureLauncher")
      .sendAsyncMessage("PictureInPicture:KeyToggle");
    await until(`${name} to pop out`, () => pips().length > before);
  }
  await until("titles", allTitled);
  const opened = titles();

  gBrowser.selectedBrowser.fixupAndLoadURIString(
    `${mediaDirectory}/Second-video.html#next`,
    { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() },
  );
  await until("the next title", () => titles().some(t => /Third video\\u2064.+\\u2064$/.test(t)));
  done({ opened, afterNext: titles() });
})().catch(error => done({ error: String(error) }));
"""

with firefox_chrome(firefox) as run:
    result = run(OPEN_TABS_AND_POP_THEM_OUT, f"file://{media_directory}")

prefix = "Picture-in-Picture — "
expected = {
    "opened": [prefix + "First video", prefix + "Second video"],
    "afterNext": [prefix + "First video", prefix + "Third video"],
}
SOUND_TAG = re.compile("\u2064[\u2060-\u2063]+\u2064$")
if "error" in result:
    raise SystemExit(result["error"])
plain = {when: [SOUND_TAG.sub("", t) for t in titles] for when, titles in result.items()}
if plain != expected:
    raise SystemExit(f"expected {expected}, got {result}")
tags = {when: {SOUND_TAG.search(t)[0] for t in titles} for when, titles in result.items()}
if len(tags["opened"]) != 2 or tags["afterNext"] != tags["opened"]:
    raise SystemExit(f"each tab needs its own lasting sound tag, got {tags}")
print(f"named after their tabs: {result}")
