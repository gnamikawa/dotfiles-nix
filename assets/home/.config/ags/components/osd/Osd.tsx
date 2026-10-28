import { Gtk } from "ags/gtk4";
import { With, createEffect } from "ags";
import { lucideIcon } from "../../common/icons";
import { faderFillPx, isFader, osdContent, osdIconFor } from "../../common/osd";

export default function Osd() {
  let plate: Gtk.Box | null = null;
  // <With> rebuilds this subtree per trigger and GTK can miss the old bounds; force a full redraw.
  createEffect(() => {
    osdContent();
    plate?.queue_draw();
  });

  return (
    <box
      $={(self) => (plate = self)}
      class="osd-plate"
      orientation={Gtk.Orientation.HORIZONTAL}
      spacing={8}
      valign={Gtk.Align.CENTER}
      halign={Gtk.Align.CENTER}
    >
      <With value={osdContent}>
        {(c) => {
          if (c === null) return <box />;
          const icon = osdIconFor(c);
          if (isFader(c.kind)) {
            return (
              <box orientation={Gtk.Orientation.HORIZONTAL} spacing={8}>
                <image
                  class="osd-icon"
                  pixelSize={18}
                  $={(self) => self.set_from_gicon(lucideIcon(icon))}
                />
                <box class="osd-fader-track" valign={Gtk.Align.CENTER}>
                  <box
                    class={`osd-fader-fill ${c.on === false ? "muted" : ""}`}
                    widthRequest={faderFillPx(c.level)}
                  />
                </box>
              </box>
            );
          }
          return (
            <image
              class={`osd-icon osd-toggle-icon ${c.on ? "on" : "off"}`}
              pixelSize={22}
              $={(self) => self.set_from_gicon(lucideIcon(icon))}
            />
          );
        }}
      </With>
    </box>
  );
}
