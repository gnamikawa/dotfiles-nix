// @ts-check
try {
  const PIP_WINDOW_TYPE = "Toolkit:PictureInPicture";
  const PIP_TITLE = "Picture-in-Picture";
  const REFRESH_MS = 500;
  const TAGS = "sound-tags";

  const DIGITS = ["\u2060", "\u2061", "\u2062", "\u2063"];
  const EDGE = "\u2064";
  const tagFor = (/** @type {number} */ number) =>
    EDGE +
    [...number.toString(DIGITS.length)]
      .map((digit) => DIGITS[Number(digit)])
      .join("") +
    EDGE;

  const tagTitlesInThisProcess = (/** @type {string} */ tagsKey) => {
    const ANY_TAG = /\u2064[\u2060-\u2063]+\u2064/g;

    const tagTitle = (/** @type {Document} */ document) => {
      const browserId = document?.defaultView?.browsingContext?.browserId;
      const tag = Services.cpmm.sharedData.get(tagsKey)?.get(browserId);
      if (!tag || document.contentType !== "text/html") return;
      const plain = document.title.replace(ANY_TAG, "");
      if (document.title !== plain + tag) document.title = plain + tag;
    };

    const tagOpenDocuments = () => {
      const tags = Services.cpmm.sharedData.get(tagsKey) ?? new Map();
      for (const browserId of tags.keys()) {
        const top = BrowsingContext.getCurrentTopByBrowserId(browserId);
        for (const context of top?.getAllBrowsingContextsInSubtree() ?? []) {
          const window = /** @type {Window} */ (context.docShell?.domWindow);
          if (window) tagTitle(window.document);
        }
      }
    };

    Services.obs.addObserver(
      (/** @type {Document & nsISupports} */ document) => tagTitle(document),
      "document-title-changed",
    );
    Services.cpmm.sharedData.addEventListener("change", tagOpenDocuments);
    tagOpenDocuments();
  };
  Services.ppmm.loadProcessScript(
    "data:application/javascript;charset=utf-8," +
      encodeURIComponent(
        `(${tagTitlesInThisProcess})(${JSON.stringify(TAGS)});`,
      ),
    true,
  );

  const tags = new Map();
  let tagged = 0;
  const tagTabWithSound = (/** @type {CustomEvent} */ { target, detail }) => {
    const tab = /** @type {BrowserWindow.MozTabbrowserTab} */ (target);
    if (!detail.changed.includes("soundplaying") || !tab.soundPlaying) return;
    const { browserId } = tab.linkedBrowser;
    const tag = tags.get(browserId) ?? tagFor(++tagged);
    tags.delete(browserId);
    tags.set(browserId, tag);
    Services.ppmm.sharedData.set(TAGS, tags);
    Services.ppmm.sharedData.flush();
  };

  const nameAfterItsTab = (/** @type {Window} */ window) => {
    const { PictureInPicture } = ChromeUtils.importESModule(
      "moz-src:///toolkit/components/pictureinpicture/PictureInPicture.sys.mjs",
    );
    const tabTitle =
      PictureInPicture.weakWinToBrowser.get(window)?.contentTitle;
    if (!tabTitle) return;
    const title = `${PIP_TITLE} — ${tabTitle}`;
    if (window.document.title !== title) window.document.title = title;
  };

  const keepNamed = (/** @type {Window} */ window) => {
    window.document.querySelector("title")?.removeAttribute("data-l10n-id");
    window.setTimeout(() => nameAfterItsTab(window), 0);
    window.setInterval(() => nameAfterItsTab(window), REFRESH_MS);
  };

  const prepare = (/** @type {Window} */ window) => {
    const type = window.document.documentElement.getAttribute("windowtype");
    if (type === PIP_WINDOW_TYPE) keepNamed(window);
    if (type === "navigator:browser") {
      window.addEventListener("TabAttrModified", tagTabWithSound);
    }
  };

  Services.obs.addObserver((/** @type {Window & nsISupports} */ window) => {
    window.addEventListener("load", () => prepare(window), { once: true });
  }, "domwindowopened");
} catch (error) {
  Components.utils.reportError(error);
}
