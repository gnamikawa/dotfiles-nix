import glob
import http.server
import json
import os
import re
import socket
import stat
import sys
import threading
import time

from marionette import firefox_chrome

firefox, media_directory = sys.argv[1:]
MEDIA = f"file://{media_directory}"

PAGE_DELAY_S = 6
BYTES_BEFORE_THE_STALL = 200_000


class SlowSite(http.server.BaseHTTPRequestHandler):
    """Serve a page late, and a video that stalls soon after its header."""

    protocol_version = "HTTP/1.1"

    def do_GET(self):
        """Answer with the page or with the start of the video."""
        is_page = self.path.endswith(".html")
        if is_page:
            time.sleep(PAGE_DELAY_S)
            body = b"<title>Slow video</title><video src=clip.webm></video>"
        else:
            with open(f"{media_directory}/clip.webm", "rb") as clip:
                body = clip.read()
            assert len(body) > 2 * BYTES_BEFORE_THE_STALL
        self.send_response(200)
        self.send_header("Content-Type", "text/html" if is_page else "video/webm")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body if is_page else body[:BYTES_BEFORE_THE_STALL])
        self.wfile.flush()
        if not is_page:
            time.sleep(600)

    def log_message(self, *_):
        """Keep the build log free of requests."""


site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), SlowSite)
site.daemon_threads = True
threading.Thread(target=site.serve_forever, daemon=True).start()
SLOW_PAGE = f"http://127.0.0.1:{site.server_port}/Slow-video.html"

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
    if (["First", "Second"].includes(name)) await until(`${name} sound`, () => tab.soundPlaying);
  };
  await open(main, "First");
  await open(main, "Paused");
  await open(other, "Second");
  other.gBrowser.removeTab(other.gBrowser.tabs[0]);
});
"""
)

CHOOSE_TABS = (
    HELPERS
    + """
const [media] = arguments;
run(async () => {
  const { gBrowser } = main;
  const open = async name => {
    const tab = gBrowser.addTrustedTab(`${media}/${name}-video.html`);
    await until(name, () => tab.linkedBrowser.contentTitle.startsWith(`${name} video`));
    return tab;
  };
  await open("Bystander");
  const chosen = await open("Chosen");
  const unloaded = await open("Unloaded");
  await gBrowser.discardBrowser(unloaded, true);
  if (unloaded.linkedPanel) throw new Error("the tab is still loaded");
  gBrowser.addToMultiSelectedTabs(chosen);
  gBrowser.addToMultiSelectedTabs(unloaded);
});
"""
)

BRING_A_PAUSED_VIDEO_TO_THE_FRONT = (
    HELPERS
    + """
const [media] = arguments;
run(async () => {
  const tab = main.gBrowser.addTrustedTab(`${media}/Front-video.html`);
  main.gBrowser.selectedTab = tab;
  await until("Front", () => tab.linkedBrowser.contentTitle.startsWith("Front video"));
});
"""
)

PIP_TITLES = (
    HELPERS
    + """
run(async () => {
  await new Promise(resolve => main.setTimeout(resolve, 1000));
  return pips().map(pip => pip.document.title.match(/(\\w+) video/)[1]).sort();
});
"""
)

CHOOSE_A_TAB_THAT_STILL_LOADS = (
    HELPERS
    + """
const [page] = arguments;
run(async () => {
  main.gBrowser.addToMultiSelectedTabs(main.gBrowser.addTrustedTab(page));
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

    expect("choosing tabs", run(CHOOSE_TABS, MEDIA), None)
    ask("pop-out")
    popped = run(PIP_TITLES)
    if not {"Chosen", "Unloaded"} <= set(popped):
        raise SystemExit(f"selected tabs start and pop out, even unloaded ones, got {popped}")
    if "Bystander" in popped:
        raise SystemExit(f"an open tab you did not select stays as it is, got {popped}")

    expect("closing the pips again", run(CLOSE_PIPS), None)
    expect("a paused video in front", run(BRING_A_PAUSED_VIDEO_TO_THE_FRONT, MEDIA), None)
    ask("pop-out")
    popped = run(PIP_TITLES)
    if "Front" in popped or "Bystander" in popped:
        raise SystemExit(f"with nothing selected only playing videos pop out, got {popped}")

    expect("closing the pips once more", run(CLOSE_PIPS), None)
    expect("choosing a slow tab", run(CHOOSE_A_TAB_THAT_STILL_LOADS, SLOW_PAGE), None)
    ask("pop-out")
    popped = run(PIP_TITLES)
    if "Slow" not in popped:
        raise SystemExit(f"a tab chosen while it loads pops out before its video has, got {popped}")
