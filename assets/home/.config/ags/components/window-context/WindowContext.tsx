import { createBinding, createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import { audio } from "../../common/audio";
import { onClickRelease } from "../../common/click";
import { bindLucideIcon } from "../../common/icons";
import { faderFillPx, osdIconFor } from "../../common/osd";
import {
  audioScope,
  cursoredDevice,
  deviceSounds,
  focusedSound,
  focusedStreams,
  routeToSpeaker,
} from "../../common/window-context";

const SILENT = { level: 0, muted: true };

const asPercent = (level: number) => `${Math.round(level * 100)}%`;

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

  const soundOfDevice = (id: number | undefined) =>
    deviceSounds().get(id ?? -1) ?? SILENT;
  const sound = createComputed(() =>
    audioScope() === "global"
      ? soundOfDevice(cursoredDevice()?.id)
      : (focusedSound() ?? SILENT),
  );
  const percent = createComputed(() => Math.round(sound().level * 100));
  const soundIcon = createComputed(() =>
    osdIconFor({ kind: "volume", on: !sound().muted }),
  );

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
          label={audioScope((s) =>
            s === "global" ? "Selected device" : "This window",
          )}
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
          label={sound((s) => asPercent(s.level))}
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
              {d.speakers.map((sp) => (
                <box
                  class={`window-context-row ${
                    sp.id === d.currentDeviceId ? "current" : ""
                  }`}
                  $={(self) => {
                    onClickRelease(self, () => routeToSpeaker(sp, d.scope));
                    createEffect(() => {
                      const ctx = self.get_style_context();
                      if (cursoredDevice()?.id === sp.id)
                        ctx.add_class("cursored");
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
                  <label
                    class="window-context-percent"
                    visible={d.scope === "global"}
                    label={createComputed(() => {
                      const { level, muted } = soundOfDevice(sp.id);
                      return muted ? "muted" : asPercent(level);
                    })}
                    xalign={1}
                  />
                  <image
                    class="window-context-check"
                    iconName="object-select-symbolic"
                    pixelSize={14}
                    opacity={sp.id === d.currentDeviceId ? 1 : 0}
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
