{ pkgs }:

let
  fontsConf = import ../modules/clip-studio/fonts.nix { inherit pkgs; };
in
pkgs.runCommand "clip-studio-sees-only-english-and-japanese-fonts"
  {
    nativeBuildInputs = [ pkgs.fontconfig ];
  }
  ''
    export HOME="$TMPDIR"
    export FONTCONFIG_FILE=${fontsConf}
    fc-list --format "%{family[0]}\n" | sort -u >families

    echo "Families Clip Studio sees:"
    cat families

    for wanted in "Noto Sans" "Noto Serif" "Noto Sans CJK JP"; do
      if ! grep -qx "$wanted" families; then
        echo "missing: $wanted"
        exit 1
      fi
    done

    if grep -vx -e "Noto Sans" -e "Noto Serif" -e "Noto Sans CJK [A-Z][A-Z]" families >unexpected; then
      echo "Clip Studio sees fonts beyond English and Japanese:"
      cat unexpected
      exit 1
    fi

    touch "$out"
  ''
