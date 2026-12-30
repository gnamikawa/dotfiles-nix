import { Gtk } from "ags/gtk4";
import { VERB_COLUMNS } from "../../common/system-menu";
import AudioDevices from "../audio-devices/AudioDevices";

export default function SystemMenu() {
  return (
    <box class="system-menu-wrap">
      <box
        class="system-menu"
        orientation={Gtk.Orientation.VERTICAL}
        hexpand
        vexpand
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
      >
        <label class="system-menu-heading" label="Sound output" xalign={0} />
        <AudioDevices scope="global" />
        <box class="system-menu-legend" spacing={24}>
          {VERB_COLUMNS.map((column) => (
            <box
              orientation={Gtk.Orientation.VERTICAL}
              valign={Gtk.Align.START}
              spacing={6}
              hexpand
            >
              {column.map((verb) => (
                <box spacing={8}>
                  <label class="system-menu-key" label={verb.keyWithAltShift} />
                  <label label={verb.label} xalign={0} />
                </box>
              ))}
            </box>
          ))}
        </box>
      </box>
    </box>
  );
}
