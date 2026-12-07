{ pkgs, blender }:

pkgs.runCommand "blender-starts-with-vmv-ready-to-set-vertical-text"
  {
    FONTCONFIG_FILE = pkgs.makeFontsConf { fontDirectories = [ pkgs.noto-fonts-cjk-sans ]; };
  }
  ''
    export HOME="$TMPDIR"
    ${blender}/bin/blender --background --factory-startup --python-exit-code 1 \
      --python ${./blender-starts-with-vmv-ready-to-set-vertical-text.py}
    touch "$out"
  ''
