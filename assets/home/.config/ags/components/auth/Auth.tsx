import { createComputed, createState } from "ags";
import { createPoll } from "ags/time";
import { Gtk, Gdk } from "ags/gtk4";
import type { Controller } from "../../common/controller";
import {
  dotClassFor,
  dotsClassFor,
  faultSlotFor,
  PASSWORD_DOT_COUNT,
} from "../../common/auth-view";
import { VERBS, powerVerbForKey, run } from "../../common/power";
import {
  host,
  kernel,
  nixosVersion,
  generation,
  uptime,
  battery,
} from "../../common/sysinfo";

declare const SRC: string;
const ICON_BASE_BESIDE_EITHER_ENTRY = `${SRC}/../components/auth/icons`;

const BOTTOM_BAND_HEIGHT_MIRRORED_AT_TOP = 200;
const RAIL_KEY_WIDTH = "generation".length + 1;

function createGhostLitPhase() {
  const [phase, setPhase] = createState("ghost");
  return {
    phase,
    on: () => setPhase("lit"),
    off: () => setPhase("ghost"),
  };
}

export default function Auth({ controller }: { controller: Controller }) {
  const time = createPoll("", 1000, () =>
    new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  );
  const date = createPoll("", 60000, () =>
    new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }),
  );
  const up = createPoll("", 60000, uptime);
  const batt = createPoll(battery(), 60000, battery);
  const hasBattery = battery() !== null;

  function runPowerVerbFromKeyboard(
    _e: Gtk.EventControllerKey,
    keyval: number,
  ) {
    const verb = powerVerbForKey(keyval, {
      F11: Gdk.KEY_F11,
      F12: Gdk.KEY_F12,
    });
    if (verb) run(verb.command);
  }

  const PasswordEntry = () => (
    <entry
      $={controller.register}
      // Grab focus on map, not in the ref: an unrooted grab fails and the surface ignores the keyboard.
      onMap={(self) => self.grab_focus()}
      visibility={false}
      hexpand
      onNotifyText={(self) => controller.update(self)}
      onActivate={controller.submit}
    />
  );

  const Dots = () => (
    <box
      class={createComputed(() =>
        dotsClassFor(
          controller.fault(),
          controller.shake(),
          controller.phase(),
        ),
      )}
      spacing={12}
      halign={Gtk.Align.CENTER}
    >
      {Array.from({ length: PASSWORD_DOT_COUNT }, (_, i) => (
        <box
          class={createComputed(() =>
            dotClassFor(i, controller.fault(), controller.password().length),
          )}
        />
      ))}
    </box>
  );

  const faultSlot = createComputed(() => faultSlotFor(controller.fault()));

  const Core = () => (
    <box
      class="core"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={20}
      halign={Gtk.Align.CENTER}
    >
      <label class="date" label={date} />
      <label class="time" label={time} />
      <Dots />
      <label
        class={faultSlot((slot) => slot.className)}
        label={faultSlot((slot) => slot.text)}
      />
      <PasswordEntry />
    </box>
  );

  const rows: Array<[string, any]> = [
    ["host", host],
    ["system", `NixOS ${nixosVersion}`],
    ["kernel", kernel],
    ["generation", generation],
    ["uptime", up],
  ];
  if (hasBattery)
    rows.push(["battery", createComputed(() => `${batt()?.pct ?? 0}%`)]);

  const Rail = () => {
    const near = createGhostLitPhase();
    return (
      <box
        class={createComputed(() => `rail ${near.phase()}`)}
        orientation={Gtk.Orientation.VERTICAL}
        valign={Gtk.Align.END}
      >
        <Gtk.EventControllerMotion onEnter={near.on} onLeave={near.off} />
        {rows.map(([key, value]) => (
          <box>
            <label
              class="rail-key"
              label={key}
              xalign={0}
              widthChars={RAIL_KEY_WIDTH}
            />
            <label class="rail-val" label={value} xalign={0} />
          </box>
        ))}
      </box>
    );
  };

  const Verbs = () => {
    const near = createGhostLitPhase();
    const slot = createGhostLitPhase();
    const [nameLeftInPlaceToFadeOut, setName] = createState("");
    return (
      <box class="rail" spacing={10} valign={Gtk.Align.END}>
        <Gtk.EventControllerMotion onEnter={near.on} onLeave={near.off} />
        <label
          class={createComputed(() => `verb-label slot ${slot.phase()}`)}
          label={nameLeftInPlaceToFadeOut}
          widthChars={10}
          xalign={1}
          valign={Gtk.Align.CENTER}
        />
        <box spacing={4}>
          {VERBS.map((v) => (
            <box class={createComputed(() => `verb ${near.phase()}`)}>
              <Gtk.EventControllerMotion
                onEnter={() => {
                  setName(v.label);
                  slot.on();
                }}
                onLeave={slot.off}
              />
              <Gtk.GestureClick onPressed={() => run(v.command)} />
              <image
                file={`${ICON_BASE_BESIDE_EITHER_ENTRY}/${v.icon}.png`}
                pixelSize={16}
                valign={Gtk.Align.CENTER}
              />
            </box>
          ))}
        </box>
      </box>
    );
  };

  return (
    <box class="warm" orientation={Gtk.Orientation.VERTICAL} hexpand vexpand>
      <Gtk.EventControllerKey onKeyPressed={runPowerVerbFromKeyboard} />
      <box heightRequest={BOTTOM_BAND_HEIGHT_MIRRORED_AT_TOP} />
      <box vexpand halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER} hexpand>
        <Core />
      </box>
      <box heightRequest={BOTTOM_BAND_HEIGHT_MIRRORED_AT_TOP}>
        <box hexpand halign={Gtk.Align.START} valign={Gtk.Align.END}>
          <Rail />
        </box>
        <box halign={Gtk.Align.END}>
          <Verbs />
        </box>
      </box>
    </box>
  );
}
