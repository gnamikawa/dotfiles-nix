setup() {
  launcher="$BATS_TEST_TMPDIR/clip-studio-paint"
  stubs="$BATS_TEST_TMPDIR/stubs"
  mkdir -p "$stubs"
  cat >"$stubs/wine" <<EOF
#!/bin/sh
case "\$1" in
  reg)
    if [ "\$3" = 'HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts' ]; then
      printf '\r\n%s\r\n' "\$3"
      printf '    Arial (TrueType)    REG_SZ    arial.ttf\r\n'
      printf '    Noto Serif Khitan (TrueType)    REG_SZ    Z:\\\\nix\\\\store\\\\old-noto\\\\Khitan.otf\r\n'
      printf '    @Noto Sans CJK JP (TrueType)    REG_SZ    Z:\\\\nix\\\\store\\\\clip-studio-fonts\\\\NotoSansCJK.ttc\r\n'
    fi
    ;;
  regedit)
    cp "\$WINEPREFIX/drive_c/forget-fonts.reg" "$BATS_TEST_TMPDIR/forgotten-fonts.reg"
    echo "\$WINEPREFIX \$*" >>"$BATS_TEST_TMPDIR/regedit-calls"
    ;;
  *)
    echo "\$WINEPREFIX|\$WINEDLLOVERRIDES|\$WEBVIEW2_BROWSER_EXECUTABLE_FOLDER|\$1|\$FONTCONFIG_FILE"
    ;;
esac
EOF
  printf '#!/bin/sh\necho "$WINEPREFIX $*" >>"%s"\nrm -f "$WINEPREFIX/drive_c/windows/system32/dcomp.dll"\n' "$BATS_TEST_TMPDIR/wineboot-calls" >"$stubs/wineboot"
  chmod +x "$stubs/wine" "$stubs/wineboot"
  export PATH="$stubs:$PATH"

  dxvk="$BATS_TEST_TMPDIR/dxvk/x64"
  mkdir -p "$dxvk"
  touch "$dxvk/d3d11.dll" "$dxvk/d3d10core.dll" "$dxvk/dxgi.dll" "$BATS_TEST_TMPDIR/dcomp.dll"
  {
    echo "dxvk_dir=$dxvk"
    echo "dcomp_dll=$BATS_TEST_TMPDIR/dcomp.dll"
    echo "webview2_dir=/nix/store/webview2"
    echo "fonts_conf=/nix/store/clip-studio-fonts.conf"
    cat "$CLIP_STUDIO_LAUNCHER_SH"
  } >"$launcher"
  export CLIP_STUDIO_PREFIX="$BATS_TEST_TMPDIR/prefix"
}

@test "without a prefix the launcher points you to the setup runbook" {
  run bash "$launcher"
  [ "$status" -eq 1 ]
  [[ "$output" == *"docs/maintenance.md"* ]]
}

@test "the Nix-built DLLs are linked into the prefix, because Wine loads native DLLs only from inside it" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  for dll in d3d11.dll d3d10core.dll dxgi.dll dcomp.dll; do
    [ -L "$CLIP_STUDIO_PREFIX/drive_c/windows/system32/$dll" ]
  done
}

@test "native DLLs win for this run only, Wine's own gdiplus replaces the native one that looks up fonts by upper-cased path, and Wine's menu builder and Edge's updater stay off" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  run bash "$launcher"
  [[ "$output" == *"|d3d11,d3d10core,dxgi,dcomp=n;gdiplus=b;winemenubuilder.exe,MicrosoftEdgeUpdate.exe=d|"* ]]
}

@test "a new Wine build updates the prefix first, because Wine's own check compares Nix store timestamps that never change" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  [ "$(cat "$BATS_TEST_TMPDIR/wineboot-calls")" = "$CLIP_STUDIO_PREFIX -u" ]
}

@test "the Wine build that last updated the prefix does not update it again, so an ordinary start stays fast" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  bash "$launcher"
  [ "$(wc -l <"$BATS_TEST_TMPDIR/wineboot-calls")" -eq 1 ]
}

@test "the DLL links are made after the prefix update, because the update rewrites Wine's own DLLs in system32" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  [ -L "$CLIP_STUDIO_PREFIX/drive_c/windows/system32/dcomp.dll" ]
}

@test "WebView2 gets its store path through Wine's Z: drive, written with backslashes" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  run bash "$launcher"
  [[ "$output" == *'|Z:\nix\store\webview2|'* ]]
}

@test "Wine reads Clip Studio's own font list, because DirectWrite opens every listed font on each start" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  run bash "$launcher"
  [[ "$output" == *"|/nix/store/clip-studio-fonts.conf" ]]
}

@test "a new font list drops every font registered by Unix path, because Wine keeps loading any font the registry names by full path" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  grep -qF '"Noto Serif Khitan (TrueType)"=-' "$BATS_TEST_TMPDIR/forgotten-fonts.reg"
  grep -qF '"@Noto Sans CJK JP (TrueType)"=-' "$BATS_TEST_TMPDIR/forgotten-fonts.reg"
}

@test "fonts installed inside the prefix stay registered when the font list changes" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  [ -f "$BATS_TEST_TMPDIR/forgotten-fonts.reg" ]
  ! grep -qF 'Arial' "$BATS_TEST_TMPDIR/forgotten-fonts.reg"
}

@test "the font list that last cleaned the registry does not clean it again, so an ordinary start stays fast" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  bash "$launcher"
  bash "$launcher"
  [ "$(wc -l <"$BATS_TEST_TMPDIR/regedit-calls")" -eq 1 ]
}
