{
  pkgs,
  config,
  ...
}:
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
    baobab
  ];

  purerefWithoutNetwork = pkgs.pureref.override { blockNetwork = true; };

  fspyWithoutNetwork = pkgs.fspy.override {
    appimageTools = pkgs.appimageTools // {
      wrapType2 = args: pkgs.appimageTools.wrapType2 (args // { unshareNet = true; });
    };
  };

  creativeAndMedia = [
    pkgs.krita
    purerefWithoutNetwork
    fspyWithoutNetwork
    pkgs.mpv
    pkgs.audacity
  ];

  threeDPrinting = with pkgs; [ orca-slicer ];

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
    ++ threeDPrinting
    ++ documentsAndOffice
    ++ browsers
    ++ windowsCompatibility
    ++ trayApplets
    ++ miscellaneous
  );
}
