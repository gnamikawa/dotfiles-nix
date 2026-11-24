{ ... }:
{
  imports = [
    ./terminal.nix
    ../modules/firefox
    ../modules/keepassxc.nix
    ../modules/kitty.nix
    ../modules/fcitx5.nix
    ../modules/theme.nix
    ../modules/obsidian.nix
    ../modules/flatpak.nix
    ../modules/discord.nix
    ../modules/clip-studio
    ../modules/nvidia.nix
    ../modules/user-applications.nix
    ../modules/etc.nix
  ];
}
