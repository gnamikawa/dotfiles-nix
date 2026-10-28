import { createState } from "ags";

const [state, set] = createState(false);
export const systemMenuOpen = state;
export const setSystemMenuOpen = set;

export interface Verb {
  chord: string;
  label: string;
  description: string;
}

export const VERBS: Verb[] = [
  {
    chord: "Alt+Shift+R",
    label: "Reload UI",
    description: "Restart AGS + Wayland",
  },
  {
    chord: "Alt+Shift+E",
    label: "Log out",
    description: "Exit the Hyprland session",
  },
  {
    chord: "Alt+Shift+W",
    label: "Lock",
    description: "Lock the current session",
  },
  {
    chord: "Alt+Shift+F1",
    label: "Reconnect Wi-Fi",
    description: "Cycle the Wi-Fi radio off then on",
  },
  {
    chord: "Alt+Shift+F2",
    label: "Reconnect Bluetooth",
    description: "Cycle the Bluetooth radio off then on",
  },
  {
    chord: "Alt+Shift+F11",
    label: "Hibernate",
    description: "Suspend to disk",
  },
  {
    chord: "Alt+Shift+F12",
    label: "Power off",
    description: "Shut down the machine",
  },
];
