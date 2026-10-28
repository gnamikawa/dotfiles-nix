{ ... }:
{
  imports = [
    ../../profiles/graphical-session.nix

    # This host's computed slices.
    ./hyprland-outputs.nix

    # Games are decided per host, never by a profile.
    ../../modules/panelattack.nix
  ];
}
