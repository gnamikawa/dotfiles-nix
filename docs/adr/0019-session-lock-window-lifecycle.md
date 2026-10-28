# Session lock windows: plain GTK windows, one per output, held through the unlock round trip

The session lock (`assets/home/.config/ags/lock/main.tsx`) uses
Gtk4SessionLock's `ext-session-lock-v1` support. Each rule below exists because
the obvious alternative crashed, hung or locked badly:

- **Each output gets a fresh, plain `Gtk.Window`.** Gtk4SessionLock needs a
  window that has never been realized. `Astal.Window` is not used because it
  would create a layer surface. The window is not registered as an application
  window either: Gtk4SessionLock, not `Gtk.Application`, owns its Wayland
  lifecycle, and registering it makes GTK run toplevel-session cleanup after the
  output has already vanished, which crashes in
  `gdk_wayland_toplevel_remove_from_session` on hot-unplug.
- **Every surface keeps a mapped password entry.** Hyprland moves keyboard focus
  with the pointer, so any monitor's surface may receive keys. Secondary outputs
  show an opaque cover over the entry instead of unmapping it.
- **One surface is interactive: the primary output's.** Gtk4SessionLock does not
  destroy a window when its output disappears, so the tracked surfaces are
  intersected with GDK's live monitor list before choosing the primary (the
  monitor at 0,0, else the first). The choice is re-made on the next idle turn
  after a window is destroyed or the monitor list changes, because GDK's list
  and the lock's bookkeeping settle later in the same main-loop turn.
- **The process is held until the unlock round trip completes.** The `unlocked`
  signal is synchronous and arrives before the queued Wayland unlock request is
  guaranteed to have reached the compositor, and assigned windows are destroyed
  during unlock. So the lock holds the application, waits an idle turn, syncs
  the display, and only then quits. Releasing the hold is idempotent, because
  acquisition failure can be reported both by the `failed` signal and by
  `lock()`'s return value.
- **Each run has its own application instance name.** A second invocation must
  reach Gtk4SessionLock itself and fail acquisition cleanly, not be routed to
  the first process.
- **No restart policy.** A dead locker stays fail-closed; recovery is the TTY
  runbook in `docs/maintenance.md`.

## Considered options

- **Astal.Window per output.** Rejected: it creates a layer surface, which is
  not a session-lock surface.
- **Unmapping the input on secondary outputs.** Rejected: keys follow the
  pointer, so the focused surface could be one with no entry.
- **Quitting on `unlocked`.** Rejected: the unlock request may not have reached
  the compositor yet.

## Consequences

The lock's behaviour across hot-plug and unlock depends on these rules and has
no automated test; check them by hand (plug and unplug an output while locked,
unlock repeatedly) after changing `lock/main.tsx`.
