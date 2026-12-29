{ pkgs, ... }:
let
  iphoneAudio = pkgs.writeShellApplication {
    name = "iphone-audio";
    runtimeInputs = [
      pkgs.coreutils
      pkgs.glib.bin
      pkgs.gnugrep
      pkgs.systemd
    ];
    text = builtins.readFile ./iphone-audio.sh;
  };
in
{
  systemd.user.services.iphone-audio = {
    Unit = {
      Description = "Play iPhone audio on this computer while AirPods are connected";
      After = [
        "graphical-session.target"
        "wireplumber.service"
      ];
      PartOf = [ "graphical-session.target" ];
    };
    Service = {
      Type = "exec";
      ExecStart = "${iphoneAudio}/bin/iphone-audio";
      Restart = "always";
      RestartSec = 5;
    };
    Install.WantedBy = [ "graphical-session.target" ];
  };
}
