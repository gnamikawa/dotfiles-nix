import { Accessor } from "ags";
import { Gtk } from "ags/gtk4";
import Gio from "gi://Gio";
import GLib from "gi://GLib";

const LUCIDE_DIR = GLib.build_filenamev([
  GLib.get_home_dir(),
  ".local",
  "share",
  "geistdesign",
  "icons",
  "lucide",
]);

export const lucideIcon = (name: string): Gio.Icon =>
  Gio.FileIcon.new(Gio.File.new_for_path(`${LUCIDE_DIR}/${name}.svg`));

export function bindLucideIcon(
  image: Gtk.Image,
  name: Accessor<string>,
): () => void {
  image.set_from_gicon(lucideIcon(name.get()));
  return name.subscribe(() => image.set_from_gicon(lucideIcon(name.get())));
}
