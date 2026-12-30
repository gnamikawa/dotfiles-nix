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
    ../modules/wireplumber.nix
  ];

  xdg.autostart.enable = true;
}
