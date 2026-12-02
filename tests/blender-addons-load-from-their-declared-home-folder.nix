{
  pkgs,
  blender,
  config,
}:

let
  tategakiText =
    config.home.file
    |> builtins.attrValues
    |> builtins.filter (file: pkgs.lib.hasSuffix "/scripts/addons/tategaki_text" file.target)
    |> builtins.head;
in
pkgs.runCommand "blender-addons-load-from-their-declared-home-folder"
  {
    nativeBuildInputs = [ blender ];
  }
  ''
    export HOME="$TMPDIR/home"
    mkdir -p "$HOME/$(dirname ${tategakiText.target})"
    ln -s ${tategakiText.source} "$HOME/${tategakiText.target}"

    blender --background --python-exit-code 1 \
      --python ${./blender/tategaki_text_converts_and_freezes.py} 2>&1 | tee log
    grep -qx PASS log

    touch "$out"
  ''
