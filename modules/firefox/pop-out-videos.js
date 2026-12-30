try {
  const { classes, interfaces } = Components;
  const OPEN_TIMEOUT_MS = 1500;
  const POLL_MS = 50;
  const PAUSE_BETWEEN_PIPS_MS = 250;
  const OWNER_ONLY = 0o600;
  const START = "pop-out-videos:start";
  const FOUND = "pop-out-videos:found";
  const LOADING_TIMEOUT_MS = 45000;
  const NO_VIDEO_TIMEOUT_MS = 4000;
  const START_RETRY_MS = 200;

  const startVideosInThisProcess = (startMessage, foundMessage) => {
    const areaOf = (video) => video.clientWidth * video.clientHeight;
    const mainVideoIn = (document) => {
      const videos = [...document.querySelectorAll("video")];
      return (
        videos.find((video) => !video.paused) ??
        videos.sort((a, b) => areaOf(b) - areaOf(a))[0]
      );
    };

    Services.cpmm.addMessageListener(startMessage, ({ data: browserId }) => {
      const top = BrowsingContext.getCurrentTopByBrowserId(browserId);
      for (const context of top?.getAllBrowsingContextsInSubtree() ?? []) {
        const document = context.docShell?.domWindow?.document;
        const video = document && mainVideoIn(document);
        if (!video) continue;
        if (video.paused) {
          document.notifyUserGestureActivation();
          video.play().catch(() => {});
        }
        Services.cpmm.sendAsyncMessage(foundMessage, {
          browserId,
          contextId: context.id,
          canPopOut: !video.paused && video.readyState >= video.HAVE_METADATA,
        });
      }
    });
  };
  Services.ppmm.loadProcessScript(
    "data:application/javascript;charset=utf-8," +
      encodeURIComponent(
        `(${startVideosInThisProcess})(${JSON.stringify(START)}, ${JSON.stringify(FOUND)});`,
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

    const chosenTabs = () =>
      browserWindows().flatMap(({ gBrowser }) =>
        [...gBrowser.tabs].filter((tab) => tab.multiselected),
      );

    const found = new Map();
    Services.ppmm.addMessageListener(FOUND, ({ data }) => {
      if (!found.get(data.browserId)?.canPopOut)
        found.set(data.browserId, data);
    });

    const isLoading = (tab) =>
      tab.hasAttribute("busy") || tab.hasAttribute("pending");

    const startVideo = async (tab) => {
      if (!tab.linkedPanel || tab.hasAttribute("pending")) {
        tab.documentGlobal.gBrowser.reloadTab(tab);
      }
      const browser = tab.linkedBrowser;
      const { browserId } = browser;
      const wasActive = browser.docShellIsActive;
      const startedAt = Date.now();
      let lastSignOfVideoAt = startedAt;
      found.delete(browserId);
      browser.docShellIsActive = true;
      while (!found.get(browserId)?.canPopOut) {
        const now = Date.now();
        if (isLoading(tab) || found.has(browserId)) lastSignOfVideoAt = now;
        const hasNoVideo = now - lastSignOfVideoAt > NO_VIDEO_TIMEOUT_MS;
        if (tab.closing || hasNoVideo || now - startedAt > LOADING_TIMEOUT_MS) {
          browser.docShellIsActive = wasActive;
          return null;
        }
        Services.ppmm.broadcastAsyncMessage(START, browserId);
        await wait(START_RETRY_MS);
      }
      const { contextId } = found.get(browserId);
      return browser.browsingContext
        .getAllBrowsingContextsInSubtree()
        .find((context) => context.id === contextId);
    };

    const popOut = async (tab, contexts, message) => {
      if (isPoppedOut(tab)) return;
      for (const context of contexts) {
        context.currentWindowGlobal
          ?.getActor("PictureInPictureLauncher")
          .sendAsyncMessage(message);
      }
      const givesUpAt = Date.now() + OPEN_TIMEOUT_MS;
      while (!isPoppedOut(tab) && Date.now() < givesUpAt) await wait(POLL_MS);
      if (!isPoppedOut(tab)) return;
      tab.linkedBrowser.docShellIsActive = true;
      await wait(PAUSE_BETWEEN_PIPS_MS);
    };

    let lastPopOut = Promise.resolve();
    const popOutInTurn = (...details) => {
      lastPopOut = lastPopOut
        .then(() => popOut(...details))
        .catch(Components.utils.reportError);
      return lastPopOut;
    };

    const popOutIfPlaying = (tab) =>
      popOutInTurn(
        tab,
        tab.linkedBrowser.browsingContext.getAllBrowsingContextsInSubtree(),
        "PictureInPicture:AutoToggle",
      );

    const starting = new Set();
    const startAndPopOut = async (tab) => {
      starting.add(tab);
      try {
        const context = await startVideo(tab);
        if (context) {
          await popOutInTurn(tab, [context], "PictureInPicture:KeyToggle");
        }
      } catch (error) {
        Components.utils.reportError(error);
      } finally {
        starting.delete(tab);
      }
    };

    const popOutEveryVideo = async () => {
      const chosen = chosenTabs().filter(
        (tab) => !isPoppedOut(tab) && !starting.has(tab),
      );
      for (const { gBrowser } of browserWindows()) {
        gBrowser.clearMultiSelectedTabs();
      }
      const popped = chosen.map(startAndPopOut);
      for (const { gBrowser } of browserWindows()) {
        for (const tab of gBrowser.tabs) {
          if (!isPoppedOut(tab) && !starting.has(tab) && mayHaveVideo(tab)) {
            popped.push(popOutIfPlaying(tab));
          }
        }
      }
      await Promise.all(popped);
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
