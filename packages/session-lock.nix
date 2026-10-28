{
  pkgs,
  agsPackages,
  constants,
  geistdesign,
}:

let
  inherit (pkgs) lib;
  fontconfigWithoutHostFragments = pkgs.makeFontsConf {
    fontDirectories = [ pkgs.geist-font ];
    includes = [ ];
    impureFontDirectories = [ ];
  };
in
pkgs.stdenv.mkDerivation {
  pname = "genzo-session-lock";
  version = "0.1.0";

  src = lib.fileset.toSource {
    root = ../assets/home/.config/ags;
    fileset = lib.fileset.unions [
      ../assets/home/.config/ags/common
      ../assets/home/.config/ags/components
      ../assets/home/.config/ags/lock
      ../assets/home/.config/ags/tsconfig.json
    ];
  };

  nativeBuildInputs = [
    pkgs.wrapGAppsHook3
    pkgs.gobject-introspection
    agsPackages.agsFull
    pkgs.resvg
  ];

  buildInputs = [
    pkgs.gjs
    pkgs.gtk4-layer-shell
    pkgs.geist-font
    agsPackages.io
    agsPackages.astal4
    agsPackages.auth
  ];

  dontConfigure = true;
  dontBuild = true;

  installPhase = ''
    runHook preInstall

    mkdir -p $out/bin $out/share/genzo-session-lock
    cp -r . $out/share/genzo-session-lock/source
    substituteInPlace $out/share/genzo-session-lock/source/components/auth/style.css \
      --replace-fail '../geistdesign.css' 'file://${geistdesign}/geistdesign.css'

    for icon in $out/share/genzo-session-lock/source/components/auth/icons/*.svg; do
      substituteInPlace "$icon" \
        --replace-fail 'stroke="currentColor"' 'stroke="${constants.palette.dark.colors.amber."1000"}"'
      resvg -w 64 "$icon" "''${icon%.svg}.png"
    done

    ags bundle \
      $out/share/genzo-session-lock/source/lock/main.tsx \
      $out/share/genzo-session-lock/lock \
      -r $out/share/genzo-session-lock/source

    substitute $out/share/genzo-session-lock/source/lock/run.sh $out/bin/genzo-session-lock \
      --subst-var-by lock $out/share/genzo-session-lock/lock \
      --subst-var-by sessionLockLib ${pkgs.gtk4-layer-shell}/lib/libgtk4-layer-shell.so \
      --subst-var-by fontconfigFile ${fontconfigWithoutHostFragments}
    chmod +x $out/bin/genzo-session-lock

    runHook postInstall
  '';

  meta = {
    description = "Geist-styled AGS session lock using Astal Auth and Gtk4SessionLock";
    platforms = lib.platforms.linux;
    mainProgram = "genzo-session-lock";
  };
}
