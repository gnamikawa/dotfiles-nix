{ ... }:
{
  imports = [
    ./apps.nix
    ../modules/hyprland.nix
    ../modules/hypridle.nix
    ../modules/ags.nix
    ../modules/ags-session-lock.nix
    ../modules/mako.nix
  ];

  xdg.autostart.enable = true;
}
