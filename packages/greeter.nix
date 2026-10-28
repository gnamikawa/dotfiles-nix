{
  pkgs,
  agsPackages,
  constants,
  geistdesign,
}:

let
  loginScreenAstalLibraries = with agsPackages; [
    io
    astal4
    greet
  ];

  inherit (pkgs) lib;
in
pkgs.stdenv.mkDerivation {
  pname = "genzo-greeter";
  version = "0.1.0";

  src = lib.fileset.toSource {
    root = ../assets/home/.config/ags;
    fileset = lib.fileset.unions [
      ../assets/home/.config/ags/common
      ../assets/home/.config/ags/components
      ../assets/home/.config/ags/greeter
      ../assets/home/.config/ags/tsconfig.json
    ];
  };

  nativeBuildInputs = [
    pkgs.wrapGAppsHook3
    pkgs.gobject-introspection
    agsPackages.agsFull
    pkgs.resvg
  ];

  buildInputs = loginScreenAstalLibraries ++ [
    pkgs.gjs
    pkgs.geist-font
  ];

  dontConfigure = true;
  dontBuild = true;

  installPhase = ''
    runHook preInstall

    mkdir -p $out/bin $out/share
    cp -r . $out/share

    substituteInPlace $out/share/components/auth/style.css \
      --replace-fail '../geistdesign.css' 'file://${geistdesign}/geistdesign.css'

    for icon in $out/share/components/auth/icons/*.svg; do
      substituteInPlace "$icon" \
        --replace-fail 'stroke="currentColor"' 'stroke="${constants.palette.dark.colors.amber."1000"}"'
      resvg -w 64 "$icon" "''${icon%.svg}.png"
    done

    ags bundle $out/share/greeter/main.tsx $out/bin/genzo-greeter -r $out/share

    runHook postInstall
  '';

  meta = {
    description = "The greetd login screen: a clock, a password prompt, and nothing to choose";
    platforms = lib.platforms.linux;
    mainProgram = "genzo-greeter";
  };
}
