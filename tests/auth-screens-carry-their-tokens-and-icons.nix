{
  pkgs,
  greeter,
  sessionLock,
}:

let
  checkScript = ''
    failed=0

    for share in ${greeter}/share ${sessionLock}/share/genzo-session-lock/source; do
      if ! grep -q 'file:///nix/store/.*/geistdesign.css' "$share/components/auth/style.css"; then
        echo "$share: the auth stylesheet must import the token sheet by store path, because GTK loads it"
        echo "as text with no file to resolve a relative import against, and every var(--ds-...) breaks."
        failed=1
      fi
      otherRamps=$(grep -oE 'var\(--ds-[a-z]+' "$share/components/auth/style.css" | sort -u | grep -vxE 'var\(--ds-(amber|black)' || true)
      if [ -n "$otherRamps" ]; then
        echo "$otherRamps"
        echo "$share: the auth screen takes every colour from Geist's amber ramp, because a second colour language read as noise."
        failed=1
      fi
      status=0
      grep -l '"currentColor"' "$share"/components/auth/icons/*.svg > offenders || status=$?
      if [ "$status" -gt 1 ]; then
        exit "$status"
      fi
      if [ -s offenders ]; then
        cat offenders
        echo "$share: auth icons must carry a colour from constants, because resvg cannot read GTK CSS."
        failed=1
      fi
      for svg in "$share"/components/auth/icons/*.svg; do
        if [ ! -f "''${svg%.svg}.png" ]; then
          echo "$svg: every auth icon must ship as a PNG, because this GTK has no SVG loader."
          failed=1
        fi
      done
    done

    if [ -e ${greeter}/share/app.tsx ]; then
      echo "The greeter's source must leave out the session shell, so editing the shell does not rebuild the system."
      failed=1
    fi

    [ "$failed" = 0 ] && touch "$out"
  '';
in
pkgs.runCommand "auth-screens-carry-their-tokens-and-icons" { } checkScript
