{ ... }:
{
  imports = [
    ../../profiles/graphical-session.nix
    ./hyprland-outputs.nix
    ./data-drives.nix
    ../../modules/panelattack.nix
    ../../modules/clip-studio
  ];
}
