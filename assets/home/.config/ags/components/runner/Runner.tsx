import { createComputed, createEffect, createState, With } from "ags";
import { Gtk } from "ags/gtk4";
import Gdk from "gi://Gdk?version=4.0";
import AstalApps from "gi://AstalApps";
import {
  clampSelection,
  launchCommandFor,
  MAX_RUNNER_RESULTS,
  runnerOpen,
  selectionAbove,
  selectionBelow,
  setRunnerOpen,
} from "../../common/runner";
import { execCmd } from "../../common/hypr-dispatch";

const apps = new AstalApps.Apps();

export default function Runner() {
  let entry: Gtk.Entry | null = null;
  const [query, setQuery] = createState("");
  const [selected, setSelected] = createState(0);

  const results = createComputed(() =>
    apps.fuzzy_query(query().trim()).slice(0, MAX_RUNNER_RESULTS),
  );

  const resultsWithSelection = createComputed(() => {
    const rs = results();
    return { rs, sel: clampSelection(selected(), rs.length) };
  });

  function launchThroughHyprland() {
    const rs = results();
    const chosen = rs[Math.min(selected(), rs.length - 1)];
    const command = launchCommandFor(chosen, query());
    setRunnerOpen(false);
    if (command) execCmd(command);
  }

  function wire(self: Gtk.Entry) {
    entry = self;
    self.connect("activate", launchThroughHyprland);
    self.connect("changed", () => {
      setQuery(self.text ?? "");
      setSelected(0);
    });

    const arrowKeysMoveSelection = new Gtk.EventControllerKey();
    arrowKeysMoveSelection.connect("key-pressed", (_c, keyval) => {
      if (keyval === Gdk.KEY_Escape) {
        setRunnerOpen(false);
        return true;
      }
      if (keyval === Gdk.KEY_Down) {
        setSelected((i) => selectionBelow(i, results().length));
        return true;
      }
      if (keyval === Gdk.KEY_Up) {
        setSelected(selectionAbove);
        return true;
      }
      return false;
    });
    self.add_controller(arrowKeysMoveSelection);
  }

  createEffect(() => {
    if (runnerOpen()) {
      entry?.grab_focus();
    } else {
      entry?.set_text("");
      setQuery("");
      setSelected(0);
    }
  });

  return (
    <box class="runner-wrap" orientation={Gtk.Orientation.VERTICAL} spacing={0}>
      <entry
        class="runner-input"
        hexpand
        hasFrame={false}
        placeholderText="Run…"
        $={wire}
      />
      <With value={resultsWithSelection}>
        {(d) => {
          if (d.rs.length === 0) return <box />;
          return (
            <box
              class="runner-list"
              orientation={Gtk.Orientation.VERTICAL}
              spacing={0}
            >
              {d.rs.map((a, i) => (
                <box
                  class={`runner-row ${i === d.sel ? "selected" : ""}`}
                  spacing={10}
                >
                  <image
                    class="runner-icon"
                    iconName={a.iconName || "application-x-executable"}
                    pixelSize={24}
                  />
                  <box
                    orientation={Gtk.Orientation.VERTICAL}
                    hexpand
                    spacing={0}
                  >
                    <label class="runner-name" label={a.name} xalign={0} />
                    <label
                      class="runner-desc"
                      label={a.description || a.executable || ""}
                      xalign={0}
                      ellipsize={3}
                      maxWidthChars={60}
                    />
                  </box>
                </box>
              ))}
            </box>
          );
        }}
      </With>
    </box>
  );
}
