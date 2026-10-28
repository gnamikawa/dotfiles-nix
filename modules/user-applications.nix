{ pkgs, config, ... }:
let
  launchers = with pkgs; [ dmenu ];

  displayManagement = with pkgs; [
    wlr-randr
    wdisplays
  ];

  audio = with pkgs; [
    pavucontrol
    qpwgraph
  ];

  bluetoothAndNetworking = with pkgs; [
    blueman
    networkmanagerapplet
  ];

  fileManagement = with pkgs; [
    pcmanfm
    file-roller
  ];

  purerefWithoutNetwork = pkgs.pureref.override { blockNetwork = true; };

  creativeAndMedia = with pkgs; [
    krita
    blender
    purerefWithoutNetwork
    mpv
    audacity
  ];

  documentsAndOffice = with pkgs; [
    libreoffice-qt6-fresh
    zathura
  ];

  browsers = with pkgs; [ chromium ];

  wineSharedWithClipStudio = pkgs.wineWow64Packages.stagingFull;

  windowsCompatibility = [
    wineSharedWithClipStudio
    pkgs.winetricks
  ];

  trayApplets = with pkgs; [
    pa_applet
    crosspipe
    udiskie
    libnotify
  ];

  miscellaneous = with pkgs; [
    feh
    playerctl
    zbar
  ];
in
{
  home.packages = map config.lib.nixGL.wrap (
    launchers
    ++ displayManagement
    ++ audio
    ++ bluetoothAndNetworking
    ++ fileManagement
    ++ creativeAndMedia
    ++ documentsAndOffice
    ++ browsers
    ++ windowsCompatibility
    ++ trayApplets
    ++ miscellaneous
  );
}
