tablet_setting() {
  sqlite3 "file:$CLIP_STUDIO_PAINT_CONFIG?immutable=1" "SELECT $1 FROM Tablet"
}

@test "the stored tablet setting keeps mouse mode off, because in mouse mode pen-up arrives as a mouse message that Clip Studio reads after the hover packets queued behind it, and strokes drag on" {
  [ "$(tablet_setting UseMouseMode)" = 0 ]
}

@test "the stored tablet setting uses Wintab, because every Wintab packet carries its own tip state" {
  [ "$(tablet_setting ContextKind)" = 1000 ]
}
