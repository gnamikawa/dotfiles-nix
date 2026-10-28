import { Gtk } from "ags/gtk4";

export function onClickRelease(widget: Gtk.Widget, callback: () => void) {
  const gesture = new Gtk.GestureClick();
  gesture.connect("released", () => callback());
  widget.add_controller(gesture);
}
