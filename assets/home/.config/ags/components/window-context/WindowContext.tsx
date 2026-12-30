import { createBinding, createComputed, createEffect } from "ags";
import { Gtk } from "ags/gtk4";
import { audio } from "../../common/audio";
import { bindLucideIcon } from "../../common/icons";
import { faderFillPx, osdIconFor } from "../../common/osd";
import { focusedSound, focusedStreams } from "../../common/window-context";
import AudioDevices from "../audio-devices/AudioDevices";

const SILENT = { level: 0, muted: true };

export default function WindowContext() {
  const speakers = createBinding(audio, "speakers");
  const sound = createComputed(() => focusedSound() ?? SILENT);
  const percent = createComputed(() => Math.round(sound().level * 100));
  const soundIcon = createComputed(() =>
    osdIconFor({ kind: "volume", on: !sound().muted }),
  );

  let card: Gtk.Widget | null = null;
  createEffect(() => {
    speakers();
    focusedStreams();
    if (!card) return;
    card.set_size_request(-1, -1);
    const win = card.get_root();
    if (win && "set_default_size" in win) {
      (win as Gtk.Window).set_default_size(-1, -1);
    }
    card.queue_resize();
  });

  return (
    <box
      class="window-context-card"
      orientation={Gtk.Orientation.VERTICAL}
      $={(self) => (card = self)}
    >
      <box class="window-context-header" spacing={8}>
        <label
          class="window-context-header-label"
          label="This window"
          xalign={0}
          hexpand
        />
        <image
          class="window-context-sound-icon"
          pixelSize={16}
          $={(self) => bindLucideIcon(self, soundIcon)}
        />
        <box class="window-context-fader-track" valign={Gtk.Align.CENTER}>
          <box
            class={sound(
              (s) => `window-context-fader-fill ${s.muted ? "muted" : ""}`,
            )}
            widthRequest={percent(faderFillPx)}
          />
        </box>
        <label
          class="window-context-percent"
          label={percent((p) => `${p}%`)}
          xalign={1}
        />
      </box>
      <AudioDevices scope="window" />
    </box>
  );
}
