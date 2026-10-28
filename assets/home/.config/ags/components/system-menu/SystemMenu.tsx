import { Gtk } from "ags/gtk4";
import { VERBS } from "../../common/system-menu";

export default function SystemMenu() {
  return (
    <box
      class="system-menu-wrap"
      hexpand
      vexpand
      halign={Gtk.Align.FILL}
      valign={Gtk.Align.FILL}
    >
      <box
        class="system-menu"
        orientation={Gtk.Orientation.VERTICAL}
        spacing={0}
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
      >
        <box class="system-menu-header" spacing={8}>
          <label
            class="system-menu-header-label"
            label="System"
            xalign={0}
            hexpand
          />
          <label
            class="system-menu-header-hint"
            label="hold Alt+Shift"
            xalign={1}
          />
        </box>
        {VERBS.map((verb) => (
          <box class="system-menu-row" spacing={12}>
            <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={0}>
              <label class="system-menu-label" label={verb.label} xalign={0} />
              <label
                class="system-menu-desc"
                label={verb.description}
                xalign={0}
              />
            </box>
            <label class="system-menu-chord" label={verb.chord} xalign={1} />
          </box>
        ))}
      </box>
    </box>
  );
}
