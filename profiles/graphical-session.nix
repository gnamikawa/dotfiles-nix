# Graphical-session profile — the apps profile plus the graphical session
# itself: the compositor, its idle policy, and the shell surfaces (bar, lock
# screen, notifications). Both hosts run the same surfaces, so they live here; a
# host that ever needs a different one includes it by hand.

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

  # Only the graphical session starts applications at login.
  xdg.autostart.enable = true;
}
