try {
  const { classes, interfaces } = Components;
  const OPEN_TIMEOUT_MS = 1500;
  const POLL_MS = 50;
  const PAUSE_BETWEEN_PIPS_MS = 250;
  const OWNER_ONLY = 0o600;
  const START = "pop-out-videos:start";
  const STARTED = "pop-out-videos:started";
  const START_TIMEOUT_MS = 4000;
  const LOAD_AND_START_TIMEOUT_MS = 12000;
  const START_RETRY_MS = 400;

  const startVideosInThisProcess = (startMessage, startedMessage) => {
    const areaOf = (video) => video.clientWidth * video.clientHeight;
    const mainVideoIn = (document) => {
      const videos = [...document.querySelectorAll("video")];
      return (
        videos.find((video) => !video.paused) ??
        videos.sort((a, b) => areaOf(b) - areaOf(a))[0]
      );
    };
    const isPlayingWithSound = (video) =>
      !video.paused && video.readyState > 2 && video.mozHasAudio;

    Services.cpmm.addMessageListener(startMessage, ({ data: browserId }) => {
      const top = BrowsingContext.getCurrentTopByBrowserId(browserId);
      for (const context of top?.getAllBrowsingContextsInSubtree() ?? []) {
        const document = context.docShell?.domWindow?.document;
        const video = document && mainVideoIn(document);
        if (!video) continue;
        if (isPlayingWithSound(video)) {
          Services.cpmm.sendAsyncMessage(startedMessage, browserId);
        } else if (video.paused) {
          document.notifyUserGestureActivation();
          video.play().catch(() => {});
        }
      }
    });
  };
  Services.ppmm.loadProcessScript(
    "data:application/javascript;charset=utf-8," +
      encodeURIComponent(
        `(${startVideosInThisProcess})(${JSON.stringify(START)}, ${JSON.stringify(STARTED)});`,
      ),
    true,
  );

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

    const chosenTabs = () => {
      const inFront = Services.wm.getMostRecentWindow("navigator:browser");
      return browserWindows().flatMap(({ gBrowser }) => {
        const selected = [...gBrowser.tabs].filter((tab) => tab.multiselected);
        if (selected.length > 0) return selected;
        return gBrowser === inFront?.gBrowser ? [gBrowser.selectedTab] : [];
      });
    };

    const startedBrowserIds = new Set();
    Services.ppmm.addMessageListener(STARTED, ({ data: browserId }) =>
      startedBrowserIds.add(browserId),
    );

    const startVideo = async (tab) => {
      const isUnloaded = !tab.linkedPanel || tab.hasAttribute("pending");
      if (isUnloaded) tab.documentGlobal.gBrowser.reloadTab(tab);
      const browser = tab.linkedBrowser;
      const { browserId } = browser;
      const wasActive = browser.docShellIsActive;
      startedBrowserIds.delete(browserId);
      browser.docShellIsActive = true;
      const givesUpAt =
        Date.now() +
        (isUnloaded ? LOAD_AND_START_TIMEOUT_MS : START_TIMEOUT_MS);
      while (!startedBrowserIds.has(browserId) && Date.now() < givesUpAt) {
        Services.ppmm.broadcastAsyncMessage(START, browserId);
        await wait(START_RETRY_MS);
      }
      const started = startedBrowserIds.delete(browserId);
      if (!started) browser.docShellIsActive = wasActive;
      return started;
    };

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
        .filter((tab) => !isPoppedOut(tab));
      const chosen = chosenTabs().filter((tab) => !isPoppedOut(tab));
      const starting = new Map(
        chosen.map((tab) => [
          tab,
          startVideo(tab).catch((error) => {
            Components.utils.reportError(error);
            return false;
          }),
        ]),
      );
      const popOutUnlessItFails = (tab) =>
        popOut(tab).catch(Components.utils.reportError);

      for (const tab of tabs) {
        if (!starting.has(tab) && mayHaveVideo(tab))
          await popOutUnlessItFails(tab);
      }
      for (const [tab, started] of starting) {
        if (await started) await popOutUnlessItFails(tab);
      }
      for (const { gBrowser } of browserWindows()) {
        gBrowser.clearMultiSelectedTabs();
      }
    };

    const describeWindows = () =>
      browserWindows().map((window) => ({
        title: window.document.title,
        onlyPoppedOutVideos: [...window.gBrowser.tabs].every(isPoppedOut),
      }));

    const answer = async (question) => {
      if (question === "pop-out") await popOutEveryVideo();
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
