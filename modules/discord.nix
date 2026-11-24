{ pkgs, ... }:
let
  killDiscord = "-${pkgs.flatpak}/bin/flatpak kill com.discordapp.Discord";
in
{
  systemd.user.services.discord = {
    Unit = {
      Description = "Discord, started hidden";
      After = [
        "graphical-session.target"
        "flatpak-managed-install.service"
      ];
      PartOf = [ "graphical-session.target" ];
      ConditionPathExists = "%h/.local/share/flatpak/app/com.discordapp.Discord";
      StartLimitIntervalSec = 60;
      StartLimitBurst = 5;
    };
    Service = {
      Type = "simple";
      ExecStartPre = killDiscord;
      ExecStart = "${pkgs.flatpak}/bin/flatpak run com.discordapp.Discord --start-minimized";
      ExecStop = killDiscord;
      Restart = "on-failure";
      RestartSec = 2;
      RestartPreventExitStatus = 137;
    };
    Install.WantedBy = [ "graphical-session.target" ];
  };
}
