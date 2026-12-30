import { createBinding, createComputed, createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import { audio } from "../../common/audio";
import { onClickRelease } from "../../common/click";
import { lucideIcon } from "../../common/icons";
import { faderFillPx } from "../../common/osd";
import {
  type AudioScope,
  cursoredDevice,
  deviceSounds,
  focusedStreams,
  routeToSpeaker,
} from "../../common/window-context";

const SILENT = { level: 0, muted: true };

function DeviceVolume({ deviceId }: { deviceId: number }) {
  const sound = createComputed(() => deviceSounds().get(deviceId) ?? SILENT);
  return (
    <box spacing={8} valign={Gtk.Align.CENTER}>
      <image
        class="audio-devices-muted"
        gicon={lucideIcon("volume-x")}
        pixelSize={14}
        opacity={sound((s) => (s.muted ? 1 : 0))}
      />
      <box class="audio-devices-fader-track" valign={Gtk.Align.CENTER}>
        <box
          class={sound(
            (s) => `audio-devices-fader-fill ${s.muted ? "muted" : ""}`,
          )}
          widthRequest={sound((s) => faderFillPx(s.level * 100))}
        />
      </box>
    </box>
  );
}

export default function AudioDevices({ scope }: { scope: AudioScope }) {
  const speakers = createBinding(audio, "speakers");
  const globalDeviceId = createBinding(audio.defaultSpeaker, "id");

  const viewThatIgnoresVolume = createComputed(() => {
    const globalId = globalDeviceId();
    const windowDevice =
      scope === "window" ? focusedStreams()[0]?.targetEndpoint : null;
    return {
      speakers: speakers() ?? [],
      currentDeviceId: windowDevice?.id ?? globalId,
    };
  });

  return (
    <box class="audio-devices">
      <With value={viewThatIgnoresVolume}>
        {(d) =>
          d.speakers.length === 0 ? (
            <label
              class="audio-devices-empty"
              label="No audio outputs"
              xalign={0}
              hexpand
            />
          ) : (
            <box orientation={Gtk.Orientation.VERTICAL} hexpand>
              {d.speakers.map((speaker) => (
                <box
                  class={`audio-devices-row ${
                    speaker.id === d.currentDeviceId ? "current" : ""
                  }`}
                  spacing={10}
                  $={(self) => {
                    onClickRelease(self, () => routeToSpeaker(speaker, scope));
                    createEffect(() => {
                      if (cursoredDevice()?.id === speaker.id)
                        self.add_css_class("cursored");
                      else self.remove_css_class("cursored");
                    });
                  }}
                >
                  <image
                    class="audio-devices-check"
                    gicon={lucideIcon("check")}
                    pixelSize={14}
                    opacity={speaker.id === d.currentDeviceId ? 1 : 0}
                  />
                  <label
                    label={speaker.description || speaker.name || "(unknown)"}
                    xalign={0}
                    ellipsize={3}
                    maxWidthChars={40}
                    hexpand
                  />
                  {scope === "global" && <DeviceVolume deviceId={speaker.id} />}
                </box>
              ))}
            </box>
          )
        }
      </With>
    </box>
  );
}
