{ pkgs, fspy }:

let
  closure = pkgs.closureInfo { rootPaths = [ fspy ]; };
in
pkgs.runCommand "fspy-runs-without-network" { } ''
  launchers=$(grep -E -e '-fspy-[^/]*-bwrap$' ${closure}/store-paths || true)
  if [ -z "$launchers" ]; then
    echo "fspy no longer starts through a bubblewrap launcher, so nothing keeps it off the network."
    exit 1
  fi
  for launcher in $launchers; do
    if ! grep -q -e '--unshare-net' "$launcher"; then
      echo "$launcher lets fspy reach the network. fspy carries an end-of-life Electron and must stay offline."
      exit 1
    fi
  done
  touch "$out"
''
