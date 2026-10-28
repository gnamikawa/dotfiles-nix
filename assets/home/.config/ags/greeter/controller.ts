import { createState } from "ags";
import { Gtk } from "ags/gtk4";
import GLib from "gi://GLib";
import type { Controller } from "../common/controller";
import {
  acceptsPasswordInput,
  initialState,
  reduce,
  type Event,
  type Phase,
  type State,
} from "../common/auth-machine";
import { login } from "./session";

const FAULT_MS = 2000;

export function createGreeterController(
  onAuthenticated: () => void,
): Controller {
  let state: State = initialState;
  const [phase, setPhase] = createState<Phase>(state.phase);
  const [password, setPassword] = createState("");
  const [fault, setFault] = createState("");
  const [shake, setShake] = createState(0);
  const entries = new Set<Gtk.Entry>();
  let synchronising = false;
  let faultTimer = 0;

  function dispatch(event: Event): boolean {
    const previous = state;
    state = reduce(state, event);
    if (state !== previous) setPhase(state.phase);
    return state !== previous;
  }

  function writePassword(value: string) {
    setPassword(value);
    synchronising = true;
    for (const entry of entries) {
      if (entry.text !== value) entry.text = value;
    }
    synchronising = false;
  }

  function restoreFocusOnNextIdle() {
    GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
      for (const entry of entries) {
        entry.grab_focus();
      }
      return GLib.SOURCE_REMOVE;
    });
  }

  function clearFault() {
    if (faultTimer) {
      GLib.source_remove(faultTimer);
      faultTimer = 0;
    }
    setFault("");
  }

  function showFailure(message: string) {
    clearFault();
    setFault(message);
    setShake(shake() === 0 ? 1 : 0);
    writePassword("");
    faultTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, FAULT_MS, () => {
      faultTimer = 0;
      setFault("");
      return GLib.SOURCE_REMOVE;
    });
  }

  function submit() {
    if (!password() || !dispatch({ type: "submit" })) return;

    const attempt = state.attempt;
    let secret = password();
    clearFault();
    writePassword("");

    login(secret)
      .then(() => {
        secret = "";
        if (dispatch({ type: "authenticationSucceeded", attempt })) {
          onAuthenticated();
        }
      })
      .catch((message: string) => {
        secret = "";
        if (dispatch({ type: "authenticationFailed", attempt })) {
          showFailure(message);
          restoreFocusOnNextIdle();
        }
      });
  }

  function register(entry: Gtk.Entry) {
    entries.add(entry);
    entry.text = password();
    entry.connect("destroy", () => entries.delete(entry));
  }

  function update(entry: Gtk.Entry) {
    if (synchronising) return;
    if (!acceptsPasswordInput(state)) {
      synchronising = true;
      entry.text = password();
      synchronising = false;
      return;
    }
    writePassword(entry.text);
    if (entry.text.length > 0) clearFault();
  }

  dispatch({ type: "acquire" });
  dispatch({ type: "acquired" });

  return {
    phase,
    password,
    fault,
    shake,
    register,
    update,
    submit,
    focus: restoreFocusOnNextIdle,
  };
}
