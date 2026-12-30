try {
  const { classes, interfaces } = Components;
  const OPEN_TIMEOUT_MS = 1500;
  const CLOSE_TIMEOUT_MS = 1500;
  const POLL_MS = 50;
  const PAUSE_BETWEEN_PIPS_MS = 250;
  const OWNER_ONLY = 0o600;

  const browserWindows = () => [
    ...Services.wm.getEnumerator("navigator:browser"),
  ];
  const isPoppedOut = (tab) => tab.hasAttribute("pictureinpicture");

  const startAnswering = () => {
    const { setTimeout } = ChromeUtils.importESModule(
      "resource://gre/modules/Timer.sys.mjs",
    );
    const { PictureInPicture } = ChromeUtils.importESModule(
      "moz-src:///toolkit/components/pictureinpicture/PictureInPicture.sys.mjs",
    );
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const mayHaveVideo = (tab) =>
      tab.linkedPanel &&
      (tab.soundPlaying ||
        PictureInPicture.getEligiblePipVideoCount(tab.linkedBrowser)
          .totalPipCount > 0);

    const popOut = async (tab) => {
      const browser = tab.linkedBrowser;
      for (const context of browser.browsingContext.getAllBrowsingContextsInSubtree()) {
        context.currentWindowGlobal
          ?.getActor("PictureInPictureLauncher")
          .sendAsyncMessage("PictureInPicture:AutoToggle");
      }
      const givesUpAt = Date.now() + OPEN_TIMEOUT_MS;
      while (!isPoppedOut(tab) && Date.now() < givesUpAt) await wait(POLL_MS);
      if (!isPoppedOut(tab)) return;
      browser.docShellIsActive = true;
      await wait(PAUSE_BETWEEN_PIPS_MS);
    };

    const popOutEveryVideo = async () => {
      const tabs = browserWindows()
        .flatMap((window) => [...window.gBrowser.tabs])
        .filter((tab) => !isPoppedOut(tab) && mayHaveVideo(tab));
      for (const tab of tabs) {
        try {
          await popOut(tab);
        } catch (error) {
          Components.utils.reportError(error);
        }
      }
    };

    const pips = () => [
      ...Services.wm.getEnumerator("Toolkit:PictureInPicture"),
    ];

    const pauseAndCloseEveryPip = async () => {
      for (const pip of pips()) pip.document.getElementById("close").click();
      const givesUpAt = Date.now() + CLOSE_TIMEOUT_MS;
      while (pips().length > 0 && Date.now() < givesUpAt) await wait(POLL_MS);
    };

    const describeWindows = () =>
      browserWindows().map((window) => ({
        title: window.document.title,
        onlyPoppedOutVideos: [...window.gBrowser.tabs].every(isPoppedOut),
      }));

    const answer = async (question) => {
      if (question === "pop-out") await popOutEveryVideo();
      if (question === "close") await pauseAndCloseEveryPip();
      return describeWindows();
    };

    const asAscii = (value) =>
      JSON.stringify(value).replace(
        /[\u0080-\uffff]/g,
        (character) =>
          `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
      );

    const reply = async (transport, input) => {
      const reader = classes[
        "@mozilla.org/scriptableinputstream;1"
      ].createInstance(interfaces.nsIScriptableInputStream);
      reader.init(input);
      const question = reader.read(input.available()).trim();
      const line = `${asAscii(await answer(question))}\n`;
      const output = transport.openOutputStream(
        interfaces.nsITransport.OPEN_BLOCKING,
        0,
        0,
      );
      output.write(line, line.length);
      output.close();
      input.close();
    };

    const socketFile = classes["@mozilla.org/file/local;1"].createInstance(
      interfaces.nsIFile,
    );
    socketFile.initWithPath(
      `${Services.env.get("XDG_RUNTIME_DIR")}/firefox-pips-${Services.appinfo.processID}.sock`,
    );
    if (socketFile.exists()) socketFile.remove(false);

    const server = classes[
      "@mozilla.org/network/server-socket;1"
    ].createInstance(interfaces.nsIServerSocket);
    server.initWithFilename(socketFile, OWNER_ONLY, -1);
    server.asyncListen({
      onSocketAccepted: (_server, transport) => {
        const input = transport
          .openInputStream(0, 0, 0)
          .QueryInterface(interfaces.nsIAsyncInputStream);
        input.asyncWait(
          {
            onInputStreamReady: () =>
              reply(transport, input).catch(Components.utils.reportError),
          },
          0,
          0,
          Services.tm.mainThread,
        );
      },
      onStopListening: () => {},
    });
    Services.obs.addObserver(() => {
      server.close();
      if (socketFile.exists()) socketFile.remove(false);
    }, "quit-application");
  };

  const startOnce = () => {
    Services.obs.removeObserver(startOnce, "browser-delayed-startup-finished");
    try {
      startAnswering();
    } catch (error) {
      Components.utils.reportError(error);
    }
  };
  Services.obs.addObserver(startOnce, "browser-delayed-startup-finished");
} catch (error) {
  Components.utils.reportError(error);
}
