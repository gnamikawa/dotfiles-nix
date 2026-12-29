import { createEffect, With } from "ags";
import { Gtk } from "ags/gtk4";
import Gdk from "gi://Gdk?version=4.0";
import { lucideIcon } from "../../common/icons";
import {
  acceptPairing,
  acceptPairingAlways,
  declinePairing,
  pairingRequest,
  pairingWording,
  typePairingPin,
} from "../../common/pairing";

const ELLIPSIZE_END = 3;

function wirePinEntry(self: Gtk.Entry) {
  self.connect("map", () => self.grab_focus());
  self.connect("changed", () => typePairingPin(self.text ?? ""));
  self.connect("activate", acceptPairing);

  const escapeDeclines = new Gtk.EventControllerKey();
  escapeDeclines.connect("key-pressed", (_controller, keyval) => {
    if (keyval !== Gdk.KEY_Escape) return false;
    declinePairing();
    return true;
  });
  self.add_controller(escapeDeclines);
}

function Answer({
  label,
  chord,
  look,
  onAnswer,
}: {
  label: string;
  chord: string;
  look: "accept" | "decline";
  onAnswer: () => void;
}) {
  return (
    <button
      class={`pairing-card-answer ${look}`}
      hexpand
      focusable={false}
      onClicked={onAnswer}
    >
      <box spacing={8} halign={Gtk.Align.CENTER}>
        <label label={label} />
        <label class="pairing-card-chord" label={chord} />
      </box>
    </button>
  );
}

export default function PairingCard() {
  let card: Gtk.Box | null = null;
  createEffect(() => {
    pairingRequest();
    const window = card?.get_root();
    if (window && "set_default_size" in window) {
      (window as Gtk.Window).set_default_size(-1, -1);
    }
    card?.queue_resize();
  });

  return (
    <box $={(self) => (card = self)} class="pairing-card">
      <With value={pairingRequest}>
        {(request) => {
          if (request === null) return <box />;
          const wording = pairingWording(request.kind);
          return (
            <box orientation={Gtk.Orientation.VERTICAL} spacing={12}>
              <box spacing={12}>
                <image
                  pixelSize={24}
                  valign={Gtk.Align.START}
                  $={(self) => self.set_from_gicon(lucideIcon("bluetooth"))}
                />
                <box orientation={Gtk.Orientation.VERTICAL} hexpand>
                  <label
                    class="pairing-card-device"
                    label={request.device}
                    xalign={0}
                    ellipsize={ELLIPSIZE_END}
                    maxWidthChars={28}
                  />
                  <label
                    class="pairing-card-detail"
                    label={wording.detail}
                    xalign={0}
                    wrap
                    maxWidthChars={32}
                  />
                </box>
              </box>
              {request.code ? (
                <label class="pairing-card-code" label={request.code} />
              ) : (
                <box visible={false} />
              )}
              {request.kind === "enter-pin" ? (
                <entry
                  class="pairing-card-pin"
                  placeholderText="PIN"
                  maxLength={16}
                  $={wirePinEntry}
                />
              ) : (
                <box visible={false} />
              )}
              <box spacing={8} homogeneous>
                <Answer
                  label={wording.decline}
                  chord="Alt+N"
                  look="decline"
                  onAnswer={declinePairing}
                />
                {wording.accept ? (
                  <Answer
                    label={wording.accept}
                    chord="Alt+Y"
                    look="accept"
                    onAnswer={acceptPairing}
                  />
                ) : (
                  <box visible={false} />
                )}
              </box>
              {wording.acceptAlways ? (
                <Answer
                  label={wording.acceptAlways}
                  chord="Alt+Shift+Y"
                  look="accept"
                  onAnswer={acceptPairingAlways}
                />
              ) : (
                <box visible={false} />
              )}
            </box>
          );
        }}
      </With>
    </box>
  );
}
