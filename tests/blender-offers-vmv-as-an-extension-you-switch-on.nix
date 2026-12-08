{ pkgs, blender }:

pkgs.runCommand "blender-offers-vmv-as-an-extension-you-switch-on"
  {
    FONTCONFIG_FILE = pkgs.makeFontsConf { fontDirectories = [ pkgs.noto-fonts-cjk-sans ]; };
  }
  ''
    export HOME="$TMPDIR"
    ${blender}/bin/blender --background --factory-startup --python-exit-code 1 \
      --python ${./blender-offers-vmv-as-an-extension-you-switch-on.py}
    touch "$out"
  ''
