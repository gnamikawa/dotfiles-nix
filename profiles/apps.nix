# Apps profile — the terminal profile plus everything graphical that does not
# own the graphical session: applications, their theming, and the hardware
# bundles. This is the profile that is safe to activate on a distribution that
# already ships a desktop of its own, such as a work computer whose own
# interface must not be touched.
#
# The boundary against the graphical-session profile is *does a thing own the
# session*, not *is a thing graphical* (issue #43): a compositor, a bar, a
# notification daemon and a lock screen own the session; a browser, a terminal
# emulator and a GTK theme do not.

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
    ../modules/discord.nix
    ../modules/clip-studio
    # ../modules/flatpak.nix
    ../modules/nvidia.nix
    ../modules/user-applications.nix
    ../modules/etc.nix
  ];
}
