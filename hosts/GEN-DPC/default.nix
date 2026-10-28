{ ... }:
{
  imports = [
    ../../profiles/graphical-session.nix

    # This host's computed slices.
    ./hyprland-outputs.nix
  ];
}
