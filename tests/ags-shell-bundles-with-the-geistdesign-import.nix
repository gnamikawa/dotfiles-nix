{
  pkgs,
  agsPackages,
  geistdesign,
}:

let
  inherit (pkgs) lib;
in
pkgs.stdenv.mkDerivation {
  pname = "ags-shell-bundles-with-the-geistdesign-import";
  version = "1";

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
    ags bundle app.tsx "$out/bin/ags-shell" -r .

    runHook postInstall
  '';
}
