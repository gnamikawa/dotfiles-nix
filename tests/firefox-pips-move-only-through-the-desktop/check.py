import sys

from marionette import firefox_chrome

firefox, media_directory = sys.argv[1:]

READ_DRAG_RULES_OF_A_PIP = """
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
  const pip = () => Services.wm.getMostRecentWindow("Toolkit:PictureInPicture");

  const tab = gBrowser.addTrustedTab(`${mediaDirectory}/First-video.html`);
  gBrowser.selectedTab = tab;
  const browser = tab.linkedBrowser;
  await until("the video to load", () => browser.contentTitle.startsWith("First video"));
  await new Promise(resolve => window.setTimeout(resolve, 1000));
  browser.browsingContext.currentWindowGlobal
    .getActor("PictureInPictureLauncher")
    .sendAsyncMessage("PictureInPicture:KeyToggle");
  await until("the pip", () => pip()?.document.readyState === "complete");
  await new Promise(resolve => window.setTimeout(resolve, 500));

  const dragRules = element =>
    pip().InspectorUtils.getMatchingCSSRules(element)
      .map(rule => rule.cssText?.match(/-moz-window-dragging: ([^;]+);/)?.[1])
      .filter(Boolean);
  const { body } = pip().document;
  done({
    video: dragRules(pip().document.getElementById("controls")),
    draggable: [body, ...body.querySelectorAll("*")]
      .filter(element => !dragRules(element).includes("no-drag !important"))
      .map(element => element.id || element.localName),
  });
})().catch(error => done({ error: String(error) }));
"""

with firefox_chrome(firefox) as run:
    result = run(READ_DRAG_RULES_OF_A_PIP, f"file://{media_directory}")

if "error" in result:
    raise SystemExit(result["error"])
if "drag" not in result["video"]:
    raise SystemExit(f"Firefox no longer makes the video a drag handle: {result}")
if result["draggable"]:
    raise SystemExit(f"a pip must not be draggable without Super, got {result}")
print("no part of a pip is a drag handle")
