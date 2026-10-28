setup() {
  launcher="$BATS_TEST_TMPDIR/clip-studio-paint"
  stubs="$BATS_TEST_TMPDIR/stubs"
  mkdir -p "$stubs"
  printf '#!/bin/sh\necho "$WINEPREFIX|$WINEDLLOVERRIDES|$WEBVIEW2_BROWSER_EXECUTABLE_FOLDER|$1"\n' >"$stubs/wine"
  chmod +x "$stubs/wine"
  export PATH="$stubs:$PATH"

  dxvk="$BATS_TEST_TMPDIR/dxvk/x64"
  mkdir -p "$dxvk"
  touch "$dxvk/d3d11.dll" "$dxvk/d3d10core.dll" "$dxvk/dxgi.dll" "$BATS_TEST_TMPDIR/dcomp.dll"
  {
    echo "dxvk_dir=$dxvk"
    echo "dcomp_dll=$BATS_TEST_TMPDIR/dcomp.dll"
    echo "webview2_dir=/nix/store/webview2"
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

@test "native DLLs win for this run only, and Wine's menu builder and Edge's updater stay off" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  run bash "$launcher"
  [[ "$output" == *"|d3d11,d3d10core,dxgi,dcomp=n;winemenubuilder.exe,MicrosoftEdgeUpdate.exe=d|"* ]]
}

@test "WebView2 gets its store path through Wine's Z: drive, written with backslashes" {
  mkdir -p "$CLIP_STUDIO_PREFIX/drive_c/windows/system32"
  run bash "$launcher"
  [[ "$output" == *'|Z:\nix\store\webview2|'* ]]
}
