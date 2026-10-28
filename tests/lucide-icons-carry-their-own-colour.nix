{ pkgs, geistdesign }:

let
  checkScript = ''
    status=0
    grep -l '"currentColor"' ${geistdesign}/icons/lucide/*.svg > offenders || status=$?
    if [ "$status" -gt 1 ]; then
      exit "$status"
    fi
    if [ -s offenders ]; then
      cat offenders
      echo "GTK draws currentColor as black when it loads an SVG file directly, so every"
      echo "Lucide icon must carry a colour from constants instead. Offenders above."
      exit 1
    fi
    touch "$out"
  '';
in
pkgs.runCommand "lucide-icons-carry-their-own-colour" { } checkScript
