{
  pkgs,
  lib,
  config,
  ...
}:
let
  wineForClipStudio = pkgs.wineWow64Packages.stagingFull.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./wintab-buttons-follow-events.patch
      ./wintab-hover-has-no-pressure.patch
      ./wintab-system-area-is-whole-desktop.patch
      ./transparent-layered-windows-stay-unmapped.patch
      ./host-fonts-are-not-reloaded-from-the-registry.patch
    ];
  });

  cspenguinSrc = pkgs.fetchFromGitHub {
    owner = "parka6060";
    repo = "CSPenguin-Installer";
    rev = "868d022adfdc3740449241f4721debbf4b1b1426";
    hash = "sha256-u/1VeDEbM5RdlnjF0Vc9n9x/6Y3R5hVJO87WVZryA6I=";
  };

  upstreamDcompBuildCommand = ''
    $CXX -shared -static -O2 -std=c++17 \
      -o dcomp.dll patches/dcomp/dcomp_csp.cpp patches/dcomp/dcomp.def \
      -lole32 -lgdi32 -ldxgi -ld3d11 -luuid
  '';

  dcomp = pkgs.pkgsCross.mingwW64.stdenv.mkDerivation {
    pname = "cspenguin-dcomp";
    version = "0-unstable-2026-08-24";
    src = cspenguinSrc;
    dontConfigure = true;
    buildPhase = upstreamDcompBuildCommand;
    installPhase = "install -Dm644 dcomp.dll $out/bin/dcomp.dll";
  };

  webview2Version = "156.0.4314.50";

  webview2Cab = pkgs.fetchurl {
    url = "https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/bd9305d7-a7d7-44fe-b8bf-aefad5d6cdb5/Microsoft.WebView2.FixedVersionRuntime.${webview2Version}.x64.cab";
    hash = "sha256-/PDNVffG6O/O0FEUNy3ouP/JAywCltFuBg0mBjff5fI=";
  };

  webview2 = pkgs.stdenvNoCC.mkDerivation {
    pname = "webview2-fixed-runtime";
    version = webview2Version;
    src = webview2Cab;
    nativeBuildInputs = [ pkgs.cabextract ];
    dontUnpack = true;
    installPhase = ''
      cabextract -q -d . $src
      mv Microsoft.WebView2.FixedVersionRuntime.${webview2Version}.x64 $out
    '';
  };

  # dxvk.bin, not dxvk: the default output holds only setup_dxvk.sh, not the DLLs.
  launcherPaths = ''
    dxvk_dir=${pkgs.dxvk.bin}/x64
    dcomp_dll=${dcomp}/bin/dcomp.dll
    webview2_dir=${webview2}
    fonts_conf=${import ./fonts.nix { inherit pkgs; }}
  '';

  clipStudioPaint = pkgs.writeShellApplication {
    name = "clip-studio-paint";
    runtimeInputs = [ wineForClipStudio ];
    text = launcherPaths + builtins.readFile ./clip-studio-paint.sh;
  };

  roamingInPrefix = ".local/share/wineprefixes/clipstudio/drive_c/users/${config.home.username}/AppData/Roaming";
  roamingInRepo = "${config.home.homeDirectory}/repositories/dotfiles-nix/assets/clip-studio";
  linkedSettings = [
    "CELSYSUserData/CELSYS/CLIPStudioPaintVer1_5_0"
    "CELSYS/CLIPStudioPaint/1.5.0/Placement"
  ];
  settingsLinks =
    linkedSettings
    |> map (path: {
      name = "${roamingInPrefix}/${path}";
      value.source = config.lib.file.mkOutOfStoreSymlink "${roamingInRepo}/${path}";
    })
    |> builtins.listToAttrs;
in
{
  home.packages = [
    (config.lib.nixGL.wrap clipStudioPaint)
    (lib.hiPrio (config.lib.nixGL.wrap wineForClipStudio))
  ];

  home.file = settingsLinks;

  xdg.desktopEntries.clip-studio-paint = {
    name = "Clip Studio Paint";
    comment = "Illustration and comic drawing (Wine)";
    exec = "clip-studio-paint";
    categories = [ "Graphics" ];
    terminal = false;
    type = "Application";
  };
}
