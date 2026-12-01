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

# Writes a .reg file that deletes every font the registry lists by Unix path,
# and imports it. Wine loads any font the registry names by full path, and a
# font loaded that way never counts as stale, so fonts from an earlier font
# list or an older store path would load forever. Wine registers the fonts the
# current list names again as it starts.
forget_unix_path_fonts() {
  local reg_file="$prefix/drive_c/forget-fonts.reg" key line name
  printf 'Windows Registry Editor Version 5.00\r\n' >"$reg_file"
  for key in \
    'HKEY_LOCAL_MACHINE\Software\Microsoft\Windows NT\CurrentVersion\Fonts' \
    'HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Fonts' \
    'HKEY_CURRENT_USER\Software\Wine\Fonts\External Fonts'; do
    printf '\r\n[%s]\r\n' "$key" >>"$reg_file"
    while IFS= read -r line; do
      line="${line%$'\r'}"
      [[ $line == *"    REG_SZ    Z:\\"* ]] || continue
      name="${line#    }"
      name="${name%%    REG_SZ    *}"
      name="${name//\\/\\\\}"
      printf '"%s"=-\r\n' "${name//\"/\\\"}" >>"$reg_file"
    done < <(wine reg query "$key" 2>/dev/null)
  done
  wine regedit /S 'C:\forget-fonts.reg'
  rm -f "$reg_file"
}

fonts_stamp="$prefix/.nix-fonts-conf"
if [[ ! -f $fonts_stamp || "$(<"$fonts_stamp")" != "$fonts_conf" ]]; then
  forget_unix_path_fonts
  printf '%s\n' "$fonts_conf" >"$fonts_stamp"
fi

for dll in "$dxvk_dir/d3d11.dll" "$dxvk_dir/d3d10core.dll" "$dxvk_dir/dxgi.dll" "$dcomp_dll"; do
  ln -sf "$dll" "$system32/${dll##*/}"
done

export WINEDLLOVERRIDES="d3d11,d3d10core,dxgi,dcomp=n;gdiplus=b;winemenubuilder.exe,MicrosoftEdgeUpdate.exe=d"

wine_path_of_store_dir="Z:${webview2_dir//\//\\}"
export WEBVIEW2_BROWSER_EXECUTABLE_FOLDER="$wine_path_of_store_dir"

exec wine "$paint_exe" "$@"
