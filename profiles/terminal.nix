# Terminal profile — everything useful on a headless machine. The apps profile
# is composed on top of this one; standalone home-manager can activate this
# file directly on a non-graphical host.

{ ... }:
{
  imports = [
    ../modules/bash.nix
    ../modules/git.nix
    ../modules/neovim.nix
    ../modules/yazi.nix
    ../modules/direnv.nix
    ../modules/default-env.nix
    ../modules/assets.nix
    ../modules/base-linux.nix
    ../modules/cli-tools.nix
  ];

  # Identity, here because every profile is composed on top of this one.
  home.username = "genzo";
  home.homeDirectory = "/home/genzo";
  home.stateVersion = "25.11";
}
