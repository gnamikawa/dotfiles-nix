{ pkgs, ... }:
{
  imports = [
    ../../profiles/graphical-session.nix

    # This host's computed slices.
    ./hyprland-outputs.nix
  ];

  # Backlight control for the Fn-row brightness keys (hyprland-outputs.nix).
  # Modern brightnessctl talks to systemd-logind for the actual write, so no
  # udev rule is needed — just the package.
  home.packages = [ pkgs.brightnessctl ];
}
