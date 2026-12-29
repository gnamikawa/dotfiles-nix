try {
  const PIP_WINDOW_TYPE = "Toolkit:PictureInPicture";
  const PIP_TITLE = "Picture-in-Picture";
  const REFRESH_MS = 500;

  const nameAfterItsTab = (window) => {
    const { PictureInPicture } = ChromeUtils.importESModule(
      "moz-src:///toolkit/components/pictureinpicture/PictureInPicture.sys.mjs",
    );
    const tabTitle =
      PictureInPicture.weakWinToBrowser.get(window)?.contentTitle;
    if (!tabTitle) return;
    const title = `${PIP_TITLE} — ${tabTitle}`;
    if (window.document.title !== title) window.document.title = title;
  };

  const keepNamed = (window) => {
    const root = window.document.documentElement;
    if (root.getAttribute("windowtype") !== PIP_WINDOW_TYPE) return;
    window.document.querySelector("title")?.removeAttribute("data-l10n-id");
    window.setTimeout(() => nameAfterItsTab(window), 0);
    window.setInterval(() => nameAfterItsTab(window), REFRESH_MS);
  };

  Services.obs.addObserver((window) => {
    window.addEventListener("load", () => keepNamed(window), { once: true });
  }, "domwindowopened");
} catch (error) {
  Components.utils.reportError(error);
}
