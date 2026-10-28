{ pkgs, ... }:
{
  imports = [
    ../../profiles/graphical-session.nix
    ./hyprland-outputs.nix
  ];

  home.packages = [ pkgs.brightnessctl ];
}
