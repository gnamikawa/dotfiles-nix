{
  config,
  pkgs,
  sessionLock,
  ...
}:

let
  sessionLockPackage = config.lib.nixGL.wrap sessionLock;
  lockCommand = pkgs.writeShellScriptBin "genzo-lock" ''
    exec ${pkgs.systemd}/bin/systemctl --user start genzo-session-lock.service
  '';
in
{
  home.packages = [
    lockCommand
  ];

  systemd.user.services.genzo-session-lock = {
    Unit = {
      Description = "Geist-styled AGS session lock";
      After = [ "graphical-session.target" ];
      PartOf = [ "graphical-session.target" ];
    };
    Service = {
      Type = "exec";
      ExecStart = "${sessionLockPackage}/bin/genzo-session-lock";
      Restart = "no";
    };
  };
}
