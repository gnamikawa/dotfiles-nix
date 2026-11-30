{ ... }:
{
  imports = [
    ../../profiles/graphical-session.nix
    ./hyprland-outputs.nix
    ../../modules/panelattack.nix
    ../../modules/clip-studio
  ];
}
