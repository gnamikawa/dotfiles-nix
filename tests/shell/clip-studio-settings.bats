tablet_setting() {
  sqlite3 "file:$CLIP_STUDIO_PAINT_CONFIG?immutable=1" "SELECT $1 FROM Tablet"
}

@test "the stored tablet setting keeps mouse mode on, because under XWayland Wine reports the pen tip as button 1 and plain Wintab never sees the pen touch down" {
  [ "$(tablet_setting UseMouseMode)" = 1 ]
}

@test "the stored tablet setting uses Wintab, because mouse mode takes only pressure and tilt from Wintab" {
  [ "$(tablet_setting ContextKind)" = 1000 ]
}
