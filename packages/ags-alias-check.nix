# ags-alias-check.nix — proves AGS resolves the geistdesign tsconfig alias
# during bundling. The session is live-run, so this build is the regression
# gate for its one generated import.

{
  pkgs,
  agsPackages,
  geistdesign,
}:

let
  inherit (pkgs) lib;
in
pkgs.stdenv.mkDerivation {
  pname = "ags-geistdesign-alias-check";
  version = "1";

  # The whole shell rather than a hand-picked list: app.tsx imports across
  # the tree, and a list went stale once already when bar/ was removed.
  src = lib.fileset.toSource {
    root = ../assets/home/.config/ags;
    fileset = ../assets/home/.config/ags;
  };

  nativeBuildInputs = [ agsPackages.agsFull ];

  dontConfigure = true;
  dontBuild = true;

  installPhase = ''
    runHook preInstall

    mkdir -p "$out/bin"
    substituteInPlace tsconfig.json \
      --replace-fail /home/genzo/.local/share/geistdesign ${geistdesign}
    ags bundle app.tsx "$out/bin/ags-alias-check" -r .

    runHook postInstall
  '';
}
