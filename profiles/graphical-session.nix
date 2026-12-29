{ ... }:
{
  imports = [
    ./apps.nix
    ../modules/hyprland
    ../modules/hypridle.nix
    ../modules/ags.nix
    ../modules/ags-session-lock.nix
    ../modules/mako.nix
    ../modules/udiskie.nix
    ../modules/iphone-audio
  ];

  xdg.autostart.enable = true;
}
