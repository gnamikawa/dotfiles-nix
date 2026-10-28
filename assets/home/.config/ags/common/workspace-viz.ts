import { createComputed, createState } from "ags";
import AstalHyprland from "gi://AstalHyprland";
import GLib from "gi://GLib?version=2.0";
import { windowMenuOpen } from "./window-menu";

const HIDE_MS = 900;

const hyprland = AstalHyprland.get_default();
const [transient, setTransient] = createState(false);

let timerId = 0;

hyprland.connect("notify::focused-workspace", () => {
  setTransient(true);
  if (timerId !== 0) GLib.source_remove(timerId);
  timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, HIDE_MS, () => {
    setTransient(false);
    timerId = 0;
    return GLib.SOURCE_REMOVE;
  });
});

export const workspaceVizOpen = createComputed(
  () => transient() || windowMenuOpen(),
);

const [layoutTick, setLayoutTick] = createState(0);
export { layoutTick };
export function bumpLayoutTick(): void {
  setLayoutTick(layoutTick() + 1);
}
