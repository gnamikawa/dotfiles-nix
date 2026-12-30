import { createState } from "ags";

const [state, set] = createState(false);
export const systemMenuOpen = state;
export const setSystemMenuOpen = set;

export interface Verb {
  keyWithAltShift: string;
  label: string;
}

export const VERB_COLUMNS: Verb[][] = [
  [
    { keyWithAltShift: "R", label: "Reload UI" },
    { keyWithAltShift: "E", label: "Log out" },
    { keyWithAltShift: "W", label: "Lock" },
  ],
  [
    { keyWithAltShift: "F1", label: "Reconnect Wi-Fi" },
    { keyWithAltShift: "F2", label: "Reconnect Bluetooth" },
  ],
  [
    { keyWithAltShift: "F11", label: "Hibernate" },
    { keyWithAltShift: "F12", label: "Power off" },
  ],
  [
    { keyWithAltShift: "U", label: "Newer messages" },
    { keyWithAltShift: "D", label: "Older messages" },
  ],
];
