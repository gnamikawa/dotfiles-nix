{ config, pkgs, ... }:
{
  gtk = {
    enable = true;

    theme = {
      name = "Colloid-Teal-Dark";
      package = pkgs.colloid-gtk-theme.override {
        themeVariants = [ "teal" ];
        colorVariants = [ "dark" ];
      };
    };

    iconTheme = {
      name = "Papirus-Dark";
      package = pkgs.papirus-icon-theme;
    };

    cursorTheme = {
      name = "Adwaita";
      package = pkgs.adwaita-icon-theme;
      size = 24;
    };

    gtk2.extraConfig = ''
      gtk-application-prefer-dark-theme = 1
    '';

    gtk3.extraConfig = {
      gtk-application-prefer-dark-theme = true;
      gtk-button-images = false;
      gtk-menu-images = false;
      gtk-enable-event-sounds = false;
    };

    gtk4.theme = config.gtk.theme;
  };

  dconf.settings = {
    "org/gnome/desktop/interface" = {
      color-scheme = "prefer-dark";
      cursor-size = 24;
      font-name = "Noto Sans 10";
      document-font-name = "Noto Sans 10";
      monospace-font-name = "JetBrainsMono Nerd Font 10";
      text-scaling-factor = 1.0;
      enable-animations = true;
    };

    "org/gnome/desktop/wm/preferences" = {
      titlebar-font = "Inter Bold 11";
    };
  };

  home.sessionVariables = {
    GDK_BACKEND = "wayland,x11";
  };
}
