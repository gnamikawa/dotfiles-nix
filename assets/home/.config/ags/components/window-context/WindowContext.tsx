import { createBinding, createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import { audio, sharedSound } from "../../common/audio";
import { onClickRelease } from "../../common/click";
import { bindLucideIcon } from "../../common/icons";
import { faderFillPx, osdIconFor } from "../../common/osd";
import {
  audioScope,
  chosenVideo,
  cursorIndex,
  focusedSound,
  focusedStreams,
  focusPulse,
  routeToSpeaker,
  setCursorIndex,
  wrapCursor,
} from "../../common/window-context";

const SILENT = { level: 0, muted: true };

export default function WindowContext() {
  const speakers = createBinding(audio, "speakers");
  const globalDeviceId = createBinding(audio.defaultSpeaker, "id");

  const viewThatIgnoresVolumeAndGeometry = createComputed(() => {
    const scope = audioScope();
    const windowDevice = focusedStreams()[0]?.targetEndpoint ?? null;
    const globalId = globalDeviceId();
    return {
      scope,
      speakers: speakers() ?? [],
      currentDeviceId:
        scope === "global" ? globalId : (windowDevice?.id ?? globalId),
    };
  });

  const sound = createComputed(
    () =>
      (audioScope() === "global" ? sharedSound() : focusedSound()) ?? SILENT,
  );
  const percent = createComputed(() => Math.round(sound().level * 100));
  const soundIcon = createComputed(() =>
    osdIconFor({ kind: "volume", on: !sound().muted }),
  );

  const heading = createComputed(() => {
    if (audioScope() === "global") return "All windows";
    const video = chosenVideo();
    if (!video) return "This window";
    return video.count > 1
      ? `${video.position}/${video.count} ${video.name}`
      : video.name;
  });

  createEffect(() => {
    focusPulse();
    audioScope();
    setCursorIndex(0);
  });

  let card: Gtk.Widget | null = null;
  createEffect(() => {
    void viewThatIgnoresVolumeAndGeometry();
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
          label={heading}
          ellipsize={3}
          maxWidthChars={24}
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
      <With value={viewThatIgnoresVolumeAndGeometry}>
        {(d) =>
          d.speakers.length === 0 ? (
            <box class="window-context-empty">
              <label label="No audio outputs" xalign={0} hexpand />
            </box>
          ) : (
            <box orientation={Gtk.Orientation.VERTICAL} spacing={0}>
              {d.speakers.map((sp, i) => (
                <box
                  class={`window-context-row ${
                    sp.id === d.currentDeviceId ? "current" : ""
                  }`}
                  $={(self) => {
                    onClickRelease(self, () => routeToSpeaker(sp, d.scope));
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
                    visible={sp.id === d.currentDeviceId}
                  />
                </box>
              ))}
            </box>
          )
        }
      </With>
    </box>
  );
}
