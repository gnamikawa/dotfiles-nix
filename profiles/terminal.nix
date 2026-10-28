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

  home.username = "genzo";
  home.homeDirectory = "/home/genzo";
  home.stateVersion = "25.11";
}
