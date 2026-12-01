prefix="${CLIP_STUDIO_PREFIX:-$HOME/.local/share/wineprefixes/clipstudio}"
system32="$prefix/drive_c/windows/system32"
paint_exe='C:\Program Files\CELSYS\CLIP STUDIO 1.5\CLIP STUDIO PAINT\CLIPStudioPaint.exe'

if [[ ! -d $system32 ]]; then
  echo "clip-studio-paint: no Wine prefix at $prefix; see \"Create the Clip Studio Paint Wine prefix\" in docs/maintenance.md in dotfiles-nix" >&2
  exit 1
fi

export WINEPREFIX="$prefix"
export FONTCONFIG_FILE="$fonts_conf"

wine_build="$(readlink -f "$(command -v wine)")"
wine_build_stamp="$prefix/.nix-wine-build"
if [[ ! -f $wine_build_stamp || "$(<"$wine_build_stamp")" != "$wine_build" ]]; then
  WINEDLLOVERRIDES="winemenubuilder.exe=d" wineboot -u
  printf '%s\n' "$wine_build" >"$wine_build_stamp"
fi

for dll in "$dxvk_dir/d3d11.dll" "$dxvk_dir/d3d10core.dll" "$dxvk_dir/dxgi.dll" "$dcomp_dll"; do
  ln -sf "$dll" "$system32/${dll##*/}"
done

export WINEDLLOVERRIDES="d3d11,d3d10core,dxgi,dcomp=n;gdiplus=b;winemenubuilder.exe,MicrosoftEdgeUpdate.exe=d"

wine_path_of_store_dir="Z:${webview2_dir//\//\\}"
export WEBVIEW2_BROWSER_EXECUTABLE_FOLDER="$wine_path_of_store_dir"

exec wine "$paint_exe" "$@"
