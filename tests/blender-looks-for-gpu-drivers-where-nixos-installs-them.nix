{ pkgs, blender }:

let
  libraryPathCheck = ''import os; assert "/run/opengl-driver/lib" in os.environ.get("LD_LIBRARY_PATH", "").split(":"), os.environ.get("LD_LIBRARY_PATH")'';
  checkScript = ''
    export HOME="$TMPDIR"
    unset LD_LIBRARY_PATH
    ${blender}/bin/blender --background --factory-startup --python-exit-code 1 \
      --python-expr '${libraryPathCheck}'
    touch "$out"
  '';
in
pkgs.runCommand "blender-looks-for-gpu-drivers-where-nixos-installs-them" { } checkScript
