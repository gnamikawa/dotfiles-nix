import glob
import json
import os
import re
import socket
import stat
import sys
import time

from marionette import firefox_chrome

firefox, media_directory = sys.argv[1:]
MEDIA = f"file://{media_directory}"

HELPERS = """
const done = arguments[arguments.length - 1];
const main = Services.wm.getMostRecentWindow("navigator:browser");
const until = async (what, ready) => {
  for (let i = 0; i < 150; i++) {
    if (await ready()) return;
    await new Promise(resolve => main.setTimeout(resolve, 100));
  }
  throw new Error("timed out waiting for " + what);
};
const pips = () => [...Services.wm.getEnumerator("Toolkit:PictureInPicture")];
const run = body => body().then(done, error => done({ error: String(error) }));
"""

OPEN_VIDEOS = (
    HELPERS
    + """
const [media] = arguments;
run(async () => {
  const other = main.OpenBrowserWindow();
  await until("a second window", () => other.gBrowserInit?.delayedStartupFinished);
  const open = async (window, name) => {
    const tab = window.gBrowser.addTrustedTab(`${media}/${name}-video.html`);
    window.gBrowser.selectedTab = tab;
    await until(name, () => tab.linkedBrowser.contentTitle.startsWith(`${name} video`));
    if (name !== "Paused") await until(`${name} sound`, () => tab.soundPlaying);
  };
  await open(main, "First");
  await open(main, "Paused");
  await open(other, "Second");
  other.gBrowser.removeTab(other.gBrowser.tabs[0]);
});
"""
)

CLOSE_PIPS = HELPERS + """
run(async () => {
  for (const pip of pips()) pip.close();
  await until("the pips to close", () => pips().length === 0);
});
"""


def ask(question):
    """Send one question to Firefox's socket and return the parsed answer."""
    [path] = glob.glob(os.path.join(os.environ["XDG_RUNTIME_DIR"], "firefox-pips-*"))
    mode = stat.S_IMODE(os.stat(path).st_mode)
    if mode != 0o600:
        raise SystemExit(f"only you may talk to Firefox, but the socket is {mode:o}")
    with socket.socket(socket.AF_UNIX) as connection:
        connection.settimeout(30)
        connection.connect(path)
        connection.sendall(question.encode() + b"\n")
        answer = connection.makefile().readline()
    plain = re.compile("\u2064[\u2060-\u2063]+\u2064| — Mozilla Firefox$")
    return {plain.sub("", w["title"]): w["onlyPoppedOutVideos"] for w in json.loads(answer)}


def expect(what, actual, expected):
    """Stop the check unless the two values match."""
    if actual != expected:
        raise SystemExit(f"{what}: expected {expected}, got {actual}")


COUNT_PIPS = HELPERS + "run(async () => pips().length);"

TABS_WITH_SOUND = """
const noisyTabs = () =>
  [...Services.wm.getEnumerator("navigator:browser")]
    .flatMap(window => [...window.gBrowser.tabs])
    .filter(tab => tab.soundPlaying);
"""

COUNT_SOUNDS = HELPERS + TABS_WITH_SOUND + "run(async () => noisyTabs().length);"

WAIT_FOR_SILENCE = (
    HELPERS
    + TABS_WITH_SOUND
    + 'run(() => until("every video to pause", () => noisyTabs().length === 0));'
)

with firefox_chrome(firefox) as run:
    expect("opening the videos", run(OPEN_VIDEOS, MEDIA), None)
    expect("before", ask("windows"), {"Paused video": False, "Second video": False})

    popped_out = ask("pop-out")
    expect("pips, one from a background tab", run(COUNT_PIPS), 2)
    expect(
        "only the window whose every tab popped out is done with",
        popped_out,
        {"Paused video": False, "Second video": True},
    )

    ask("pop-out")
    expect("pips after asking again", run(COUNT_PIPS), 2)

    expect("closing the pips", run(CLOSE_PIPS), None)
    time.sleep(0.5)
    expect("after", ask("windows"), {"Paused video": False, "Second video": False})

    expect("videos still playing", run(COUNT_SOUNDS), 2)
    ask("pop-out")
    expect("pips to close", run(COUNT_PIPS), 2)
    closed = ask("close")
    expect("pips after closing all", run(COUNT_PIPS), 0)
    expect("windows given back", closed, {"Paused video": False, "Second video": False})
    expect("every video paused", run(WAIT_FOR_SILENCE), None)
