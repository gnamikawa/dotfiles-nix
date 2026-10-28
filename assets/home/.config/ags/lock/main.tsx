import app from "ags/gtk4/app";
import { createRoot } from "ags";
import { Gdk, Gtk } from "ags/gtk4";
import SessionLock from "gi://Gtk4SessionLock?version=1.0";
import GLib from "gi://GLib";
import Auth from "../components/auth/Auth";
import { findPrimaryMonitor } from "../common/monitors";
import { createLockController } from "./controller";
import authCss from "../components/auth/style.css";
import lockCss from "./style.css";

const sessionLock = SessionLock.Instance.new();
type Surface = {
  coverOverMappedEntry: Gtk.Widget;
  dispose: () => void;
  interactive: boolean;
};

const surfaces = new Map<Gdk.Monitor, Surface>();
const controller = createLockController(() => sessionLock.unlock());
let held = false;

function makeOnlyThePrimarysSurfaceInteractive() {
  const primary = findPrimaryMonitor(surfaces.keys());
  for (const [monitor, surface] of surfaces) {
    const shouldBeInteractive = monitor === primary;
    if (surface.interactive === shouldBeInteractive) continue;
    surface.coverOverMappedEntry.set_visible(!shouldBeInteractive);
    surface.interactive = shouldBeInteractive;
    if (shouldBeInteractive) controller.focus();
  }
}

function onNextIdle(callback: () => void) {
  GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
    callback();
    return GLib.SOURCE_REMOVE;
  });
}

function releaseHoldAndQuit() {
  if (held) {
    app.release();
    held = false;
  }
  app.quit();
}

sessionLock.connect("monitor", (_, monitor: Gdk.Monitor) => {
  // A plain Gtk.Window, never Astal.Window or an application window: those crash on output hot-unplug.
  const window = new Gtk.Window();
  const coverOverMappedEntry = (
    <box class="lock-secondary" hexpand vexpand />
  ) as Gtk.Widget;
  const auth = (<Auth controller={controller} />) as Gtk.Widget;

  const dispose = createRoot((dispose) => {
    const overlay = new Gtk.Overlay();
    overlay.set_child(auth);
    overlay.add_overlay(coverOverMappedEntry);
    window.set_child(overlay);
    return dispose;
  });
  surfaces.set(monitor, { coverOverMappedEntry, dispose, interactive: false });
  makeOnlyThePrimarysSurfaceInteractive();
  window.connect("destroy", () => {
    dispose();
    surfaces.delete(monitor);
    onNextIdle(makeOnlyThePrimarysSurfaceInteractive);
  });
  sessionLock.assign_window_to_monitor(window, monitor);
});

sessionLock.connect("locked", () => controller.acquired());

sessionLock.connect("failed", () => {
  controller.acquisitionFailed();
  console.error("could not acquire the compositor lock");
  releaseHoldAndQuit();
});

sessionLock.connect("unlocked", () => {
  controller.unlockSignalled();
  // Quit only after a display round trip: the unlock request may not have reached the compositor yet.
  onNextIdle(() => {
    Gdk.Display.get_default()?.sync();
    controller.unlockRoundtripCompleted();
    releaseHoldAndQuit();
  });
});

app.start({
  // Unique per run, so a second lock fails acquisition itself instead of joining this process.
  instanceName: `genzo-session-lock-${Date.now()}`,
  css: `${authCss}\n${lockCss}`,
  main() {
    if (!SessionLock.is_supported()) {
      console.error("compositor does not support ext-session-lock-v1");
      app.quit();
      return;
    }

    const monitors = Gdk.Display.get_default()?.get_monitors();
    monitors?.connect("items-changed", () =>
      onNextIdle(makeOnlyThePrimarysSurfaceInteractive),
    );

    app.hold();
    held = true;
    controller.acquire();
    if (!sessionLock.lock()) {
      controller.acquisitionFailed();
      releaseHoldAndQuit();
    }
  },
});
