{
  config,
  agsFull,
  geistdesign,
  sessionLock,
  pkgs,
  ...
}:

let
  # Wrap last: an `.override` after nixGL wrapping changes the hash but reaches no library.
  agsPackage = config.lib.nixGL.wrap agsFull;
  sessionLockPackage = config.lib.nixGL.wrap sessionLock;
in
{
  home.packages = [
    agsPackage
    sessionLockPackage
    pkgs.geist-font
  ];

  home.file.".local/share/ags".source = agsFull.jsPackage;

  home.file.".local/share/geistdesign".source = geistdesign;

  systemd.user.services.ags = {
    Unit = {
      Description = "AGS desktop shell";
      After = [ "graphical-session.target" ];
      PartOf = [ "graphical-session.target" ];
    };
    Service = {
      Type = "simple";
      ExecStart = "${agsPackage}/bin/ags run";
      Restart = "on-failure";
      KillMode = "mixed";
    };
    Install.WantedBy = [ "graphical-session.target" ];
  };
}
