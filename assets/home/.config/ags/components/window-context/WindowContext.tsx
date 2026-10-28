import { createBinding, createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import AstalHyprland from "gi://AstalHyprland";
import {
  audio,
  audioStreamIndex,
  cursorIndex,
  focusPulse,
  matchStreamsToWindow,
  setCursorIndex,
  setWindowContextOpen,
  streamPulse,
  wrapCursor,
} from "../../common/window-context";

const hyprland = AstalHyprland.get_default();

function attachClick(self: Gtk.Widget, cb: () => void) {
  const gesture = new Gtk.GestureClick();
  gesture.connect("released", () => cb());
  self.add_controller(gesture);
}

export default function WindowContext() {
  const speakers = createBinding(audio, "speakers");
  const streams = createBinding(audio, "streams");
  const defaultSpeaker = createBinding(audio, "defaultSpeaker");

  const viewThatIgnoresGeometryPolls = createComputed(() => {
    focusPulse();
    streamPulse();
    const matching = matchStreamsToWindow(
      streams() ?? [],
      audioStreamIndex(),
      hyprland.get_focused_client(),
    );
    const currentTarget =
      matching[0]?.targetEndpoint ?? defaultSpeaker() ?? null;
    return {
      speakers: speakers() ?? [],
      matching,
      currentTargetId: currentTarget?.id ?? -1,
    };
  });

  createEffect(() => {
    focusPulse();
    setCursorIndex(0);
  });

  let card: Gtk.Widget | null = null;
  createEffect(() => {
    void viewThatIgnoresGeometryPolls();
    if (!card) return;
    card.set_size_request(-1, -1);
    const win = card.get_root();
    if (win && "set_default_size" in win) {
      (win as Gtk.Window).set_default_size(-1, -1);
    }
    card.queue_resize();
  });

  return (
    <box class="window-context-card" $={(self) => (card = self)}>
      <With value={viewThatIgnoresGeometryPolls}>
        {(d) => {
          if (d.speakers.length === 0) {
            return (
              <box class="window-context-empty">
                <label label="No audio outputs" xalign={0} hexpand />
              </box>
            );
          }
          if (d.matching.length === 0) {
            return (
              <box
                class="window-context-empty"
                orientation={Gtk.Orientation.VERTICAL}
                spacing={2}
              >
                <label
                  class="window-context-empty-title"
                  label="This window makes no sound"
                  xalign={0}
                  hexpand
                />
                <label
                  class="window-context-empty-hint"
                  label="Focus a window with audio to route it"
                  xalign={0}
                  hexpand
                />
              </box>
            );
          }
          return (
            <box orientation={Gtk.Orientation.VERTICAL} spacing={0}>
              <box class="window-context-header">
                <label
                  class="window-context-header-label"
                  label="Route this window"
                  xalign={0}
                  hexpand
                />
                <label
                  class="window-context-header-count"
                  label={`${d.matching.length} stream${
                    d.matching.length === 1 ? "" : "s"
                  }`}
                  xalign={1}
                />
              </box>
              {d.speakers.map((sp, i) => (
                <box
                  class={`window-context-row ${
                    sp.id === d.currentTargetId ? "current" : ""
                  }`}
                  $={(self) => {
                    attachClick(self, () => {
                      for (const stream of d.matching) {
                        stream.set_target_endpoint(sp);
                      }
                      setWindowContextOpen(false);
                    });
                    createEffect(() => {
                      const idx = wrapCursor(cursorIndex(), d.speakers.length);
                      const ctx = self.get_style_context();
                      if (idx === i) ctx.add_class("cursored");
                      else ctx.remove_class("cursored");
                    });
                  }}
                  spacing={10}
                >
                  <image
                    class="window-context-icon"
                    iconName="audio-speakers-symbolic"
                    pixelSize={20}
                  />
                  <label
                    class="window-context-label"
                    label={sp.description || sp.name || "(unknown)"}
                    xalign={0}
                    ellipsize={3}
                    maxWidthChars={40}
                    hexpand
                  />
                  <image
                    class="window-context-check"
                    iconName="object-select-symbolic"
                    pixelSize={14}
                    visible={sp.id === d.currentTargetId}
                  />
                </box>
              ))}
            </box>
          );
        }}
      </With>
    </box>
  );
}
