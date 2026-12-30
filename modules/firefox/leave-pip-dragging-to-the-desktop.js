// @ts-check
try {
  const PIP_WINDOW_TYPE = "Toolkit:PictureInPicture";
  const NO_DRAG_HANDLES =
    "data:text/css;charset=utf-8," +
    encodeURIComponent("* { -moz-window-dragging: no-drag !important; }");

  const removeDragHandles = (/** @type {Window} */ window) => {
    const type = window.document.documentElement.getAttribute("windowtype");
    if (type !== PIP_WINDOW_TYPE) return;
    const { windowUtils } = window;
    windowUtils.loadSheetUsingURIString(
      NO_DRAG_HANDLES,
      windowUtils.USER_SHEET,
    );
  };

  Services.obs.addObserver((/** @type {Window & nsISupports} */ window) => {
    window.addEventListener("load", () => removeDragHandles(window), {
      once: true,
    });
  }, "domwindowopened");
} catch (error) {
  Components.utils.reportError(error);
}
