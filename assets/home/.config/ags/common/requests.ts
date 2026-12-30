import {
  cycleWindowMenu,
  setWindowMenuOpen,
  windowMenuOpen,
} from "./window-menu";
import {
  activateCursor,
  hideAudioCard,
  nudgeCursor,
  showAudioCard,
  stepWindowVolume,
  toggleWindowMute,
} from "./window-context";
import { dismissEveryNotification, scrollHistory } from "./notifications";
import { acceptPairing, acceptPairingAlways, declinePairing } from "./pairing";
import { setRunnerOpen } from "./runner";
import { setSystemMenuOpen, systemMenuOpen } from "./system-menu";
import { bumpLayoutTick } from "./workspace-viz";
import {
  volumeUp,
  volumeDown,
  volumeMuteToggle,
  focusedVolumeUp,
  focusedVolumeDown,
  focusedVolumeMuteToggle,
  micMuteToggle,
  brightnessUp,
  brightnessDown,
  radioToggle,
  bluetoothToggle,
} from "./hardware";
import {
  pauseAndCloseEveryPip,
  popOutEveryVideo,
} from "../services/firefox-pips";
import { cyclePrimaryPip } from "../services/window-orchestrator";
import {
  disableFloatingDimmer,
  enableFloatingDimmer,
} from "../services/floating-dimmer";

export const ALT_DOUBLE_PRESS_MS = 350;

type Reply = (response: string) => void;

function openAltHoldPeek() {
  setSystemMenuOpen(false);
  setWindowMenuOpen(true);
  showAudioCard("window");
  enableFloatingDimmer();
}

function closeAltHoldPeek() {
  setWindowMenuOpen(false);
  hideAudioCard();
  disableFloatingDimmer();
}

const HARDWARE_VERBS: Record<string, [() => unknown, string]> = {
  "volume-up": [volumeUp, "volume-raised"],
  "volume-down": [volumeDown, "volume-lowered"],
  "volume-mute-toggle": [volumeMuteToggle, "volume-mute-toggled"],
  "focused-volume-up": [focusedVolumeUp, "focused-volume-raised"],
  "focused-volume-down": [focusedVolumeDown, "focused-volume-lowered"],
  "focused-volume-mute-toggle": [
    focusedVolumeMuteToggle,
    "focused-volume-mute-toggled",
  ],
  "window-volume-up": [() => stepWindowVolume(1), "window-volume-raised"],
  "window-volume-down": [() => stepWindowVolume(-1), "window-volume-lowered"],
  "window-volume-mute-toggle": [toggleWindowMute, "window-volume-mute-toggled"],
  "mic-mute-toggle": [micMuteToggle, "mic-mute-toggled"],
  "brightness-up": [brightnessUp, "brightness-raised"],
  "brightness-down": [brightnessDown, "brightness-lowered"],
  "radio-toggle": [radioToggle, "radio-toggled"],
  "bluetooth-toggle": [bluetoothToggle, "bluetooth-toggled"],
  "pips-pop-out": [popOutEveryVideo, "popping-out"],
  "pips-close": [pauseAndCloseEveryPip, "closing-pips"],
};

export function createRequestHandler(clock: () => number) {
  let lastAltPressAt = 0;
  let newestPeekRequest = 0;
  let switchingWindows = false;

  function switchWindow(direction: 1 | -1): void {
    if (systemMenuOpen.peek()) openAltHoldPeek();
    switchingWindows = windowMenuOpen.peek();
    cycleWindowMenu(direction);
  }

  function isOvertaken(pressOrder: string | undefined): boolean {
    const order = Number(pressOrder ?? newestPeekRequest);
    if (order < newestPeekRequest) return true;
    newestPeekRequest = order;
    return false;
  }

  return function handleRequest(argv: string[], res: Reply): void {
    const hardwareVerb = HARDWARE_VERBS[argv[0] ?? ""];
    if (hardwareVerb) {
      const [action, reply] = hardwareVerb;
      action();
      res(reply);
      return;
    }

    switch (argv[0]) {
      case "window-menu-open": {
        const now = clock();
        const overtaken = isOvertaken(argv[1]);
        if (systemMenuOpen.peek() || switchingWindows) lastAltPressAt = 0;
        if (now - lastAltPressAt < ALT_DOUBLE_PRESS_MS) {
          lastAltPressAt = 0;
          setSystemMenuOpen(false);
          closeAltHoldPeek();
          cyclePrimaryPip();
          res("cycle");
          return;
        }
        lastAltPressAt = now;
        if (overtaken) {
          res("overtaken");
          return;
        }
        openAltHoldPeek();
        res("open");
        return;
      }
      case "window-menu-close":
        switchingWindows = false;
        if (isOvertaken(argv[1])) {
          res("overtaken");
          return;
        }
        closeAltHoldPeek();
        res("close");
        return;
      case "window-menu-next":
        switchWindow(1);
        res("next");
        return;
      case "window-menu-prev":
        switchWindow(-1);
        res("prev");
        return;
      case "window-context-cursor-up":
        nudgeCursor(-1);
        res("up");
        return;
      case "window-context-cursor-down":
        nudgeCursor(1);
        res("down");
        return;
      case "window-context-activate":
        activateCursor("window");
        res("activate");
        return;
      case "global-audio-activate":
        activateCursor("global");
        res("activate");
        return;
      case "runner-open":
        closeAltHoldPeek();
        setRunnerOpen(true);
        res("open");
        return;
      case "runner-close":
        setRunnerOpen(false);
        res("close");
        return;
      case "system-menu-open":
        if (isOvertaken(argv[1])) {
          res("overtaken");
          return;
        }
        if (switchingWindows) {
          res("switching");
          return;
        }
        closeAltHoldPeek();
        setSystemMenuOpen(true);
        showAudioCard("global");
        res("open");
        return;
      case "system-menu-close":
        switchingWindows = false;
        if (isOvertaken(argv[1])) {
          res("overtaken");
          return;
        }
        setSystemMenuOpen(false);
        closeAltHoldPeek();
        res("close");
        return;
      case "pairing-accept":
        acceptPairing();
        res("accept");
        return;
      case "pairing-accept-always":
        acceptPairingAlways();
        res("accept-always");
        return;
      case "pairing-decline":
        declinePairing();
        res("decline");
        return;
      case "notifications-dismiss":
        dismissEveryNotification();
        res("dismiss");
        return;
      case "notifications-newer":
        scrollHistory("newer");
        res("newer");
        return;
      case "notifications-older":
        scrollHistory("older");
        res("older");
        return;
      case "workspace-layout-changed":
        bumpLayoutTick();
        res("layout-tick-bumped");
        return;
      default:
        res(`unknown: ${argv.join(" ")}`);
    }
  };
}
