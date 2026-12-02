{ pkgs, config, ... }:
let
  sansSerifFonts = with pkgs; [
    inter
    noto-fonts
    noto-fonts-cjk-sans
    noto-fonts-color-emoji
  ];

  monospaceFonts = with pkgs; [
    nerd-fonts.jetbrains-mono
    ricty
  ];

  iconFonts = with pkgs; [ font-awesome ];

  qtThemeTools = with pkgs; [
    libsForQt5.qt5ct
    qt6Packages.qt6ct
    libsForQt5.qtstyleplugin-kvantum
    qt6Packages.qtstyleplugin-kvantum
  ];

  desktopPortals = with pkgs; [
    xdg-desktop-portal
    xdg-desktop-portal-gtk
  ];

  userDirectory = name: "${config.home.homeDirectory}/${name}";
in
{
  imports = [
    ./display-fonts.nix
    ./gtk.nix
    ./qt.nix
  ];

  fonts.fontconfig.enable = true;

  home.packages = sansSerifFonts ++ monospaceFonts ++ iconFonts ++ qtThemeTools ++ desktopPortals;

  home.sessionVariables = {
    XCURSOR_THEME = "Adwaita";
    XCURSOR_SIZE = "24";
    ELECTRON_OZONE_PLATFORM_HINT = "auto";
    _JAVA_AWT_WM_NONREPARENTING = "1";
    SDL_VIDEODRIVER = "wayland,x11";
    MOZ_ENABLE_WAYLAND = "1";
  };

  xdg = {
    enable = true;
    userDirs = {
      enable = true;
      setSessionVariables = true;
      createDirectories = true;
      desktop = userDirectory "Desktop";
      documents = userDirectory "Documents";
      download = userDirectory "Downloads";
      music = userDirectory "Music";
      pictures = userDirectory "Pictures";
      videos = userDirectory "Videos";
      templates = userDirectory "Templates";
      publicShare = userDirectory "Public";
    };
  };
}
