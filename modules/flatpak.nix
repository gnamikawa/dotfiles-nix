{ nix-flatpak, ... }:
{
  imports = [ nix-flatpak.homeManagerModules.nix-flatpak ];

  services.flatpak = {
    enable = true;
    packages = [
      "com.discordapp.Discord"
      {
        appId = "io.github.OpenToonz";
        commit = "0920c8058c12df034cc2e670fe5b88e3392368f9b8e74f2b9230c6f1b884877c";
      }
    ];
    overrides.settings."io.github.OpenToonz".Context.sockets = [ "wayland" ];
    uninstallUnmanaged = true;
    update = {
      onActivation = false;
      auto.enable = false;
    };
  };
}
