{ pkgs, agsPackages }:

let
  inherit (pkgs) lib;
  conversation = ''
    export DBUS_SYSTEM_BUS_ADDRESS="$DBUS_SESSION_BUS_ADDRESS"
    ./shell &
    gjs -m ${./bluetooth-agent/fake-bluez.js}
  '';
in
pkgs.stdenv.mkDerivation {
  pname = "bluetooth-agent-still-answers-after-garbage-collection";
  version = "1";

  src = lib.fileset.toSource {
    root = ../assets/home/.config/ags;
    fileset = ../assets/home/.config/ags;
  };

  nativeBuildInputs = [
    agsPackages.agsFull
    pkgs.dbus
    pkgs.gjs
  ];

  dontConfigure = true;
  dontBuild = true;

  installPhase = ''
    runHook preInstall

    export HOME="$TMPDIR" XDG_RUNTIME_DIR="$TMPDIR"
    cp ${./bluetooth-agent/shell.ts} shell.ts
    ags bundle shell.ts shell -r . --gtk 4
    timeout 30 dbus-run-session \
      --config-file=${pkgs.dbus}/share/dbus-1/session.conf \
      -- bash -euc ${lib.escapeShellArg conversation}
    touch "$out"

    runHook postInstall
  '';
}
