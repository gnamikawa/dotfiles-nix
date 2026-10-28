bats_require_minimum_version 1.5.0

setup() {
  launcher="$BATS_TEST_TMPDIR/genzo-session-lock"
  fakeLock="$BATS_TEST_TMPDIR/lock"
  printf '#!/bin/sh\necho "$LD_PRELOAD|$FONTCONFIG_FILE|$*"\n' >"$fakeLock"
  chmod +x "$fakeLock"
  sed -e "s|@sessionLockLib@|/lib/libgtk4-layer-shell.so|" \
    -e "s|@fontconfigFile@|/etc/fonts.conf|" \
    -e "s|@lock@|$fakeLock|" "$SESSION_LOCK_RUN_SH" >"$launcher"
  chmod +x "$launcher"
}

@test "the session lock library is preloaded first, because Gtk4SessionLock must load before GTK and Wayland" {
  run --separate-stderr env LD_PRELOAD=/lib/other.so bash "$launcher"
  [[ "$output" == "/lib/libgtk4-layer-shell.so:/lib/other.so|"* ]]
}

@test "the session lock uses only its own fontconfig file" {
  run --separate-stderr env -u LD_PRELOAD bash "$launcher"
  [[ "$output" == "/lib/libgtk4-layer-shell.so|/etc/fonts.conf|" ]]
}

@test "the session lock passes its arguments through to the lock program" {
  run --separate-stderr bash "$launcher" --flag value
  [[ "$output" == *"|--flag value" ]]
}
