import { cycleWindowMenu, setWindowMenuOpen } from "./window-menu";
import {
  activateCursor,
  nudgeCursor,
  setAudioScope,
  setWindowContextOpen,
  stepWindowVolume,
  toggleWindowMute,
} from "./window-context";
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
import { cyclePrimaryPip } from "../services/window-orchestrator";
import {
  disableFloatingDimmer,
  enableFloatingDimmer,
} from "../services/floating-dimmer";

export const ALT_DOUBLE_PRESS_MS = 350;

type Reply = (response: string) => void;

function closeAltHoldPeek() {
  setWindowMenuOpen(false);
  setWindowContextOpen(false);
  setAudioScope("window");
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
};

export function createRequestHandler(clock: () => number) {
  let lastAltPressAt = 0;
  let newestPeekRequest = 0;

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
        if (systemMenuOpen.peek()) lastAltPressAt = 0;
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
        setSystemMenuOpen(false);
        setAudioScope("window");
        setWindowMenuOpen(true);
        setWindowContextOpen(true);
        enableFloatingDimmer();
        res("open");
        return;
      }
      case "window-menu-close":
        if (isOvertaken(argv[1])) {
          res("overtaken");
          return;
        }
        closeAltHoldPeek();
        res("close");
        return;
      case "window-menu-next":
        cycleWindowMenu(1);
        res("next");
        return;
      case "window-menu-prev":
        cycleWindowMenu(-1);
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
        closeAltHoldPeek();
        setSystemMenuOpen(true);
        setAudioScope("global");
        setWindowContextOpen(true);
        res("open");
        return;
      case "system-menu-close":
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
      case "workspace-layout-changed":
        bumpLayoutTick();
        res("layout-tick-bumped");
        return;
      default:
        res(`unknown: ${argv.join(" ")}`);
    }
  };
}
