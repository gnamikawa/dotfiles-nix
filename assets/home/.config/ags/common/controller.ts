import type { Accessor } from "ags";
import type { Gtk } from "ags/gtk4";
import type { Phase } from "./auth-machine";

export type Controller = {
  phase: Accessor<Phase>;
  password: Accessor<string>;
  fault: Accessor<string>;
  shake: Accessor<number>;

  register: (entry: Gtk.Entry) => void;
  update: (entry: Gtk.Entry) => void;

  submit: () => void;
  focus: () => void;
};
