{
  config,
  agsFull,
  geistdesign,
  sessionLock,
  pkgs,
  ...
}:

let
  # Wrap last. Overriding the wrapped package silently drops any Astal libraries it adds.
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

  dconf.settings."org/blueman/general".plugin-list = [ "!AuthAgent" ];

  dconf.settings."io/astal/notifd" = {
    ignore-timeout = true;
    server-capabilites = [ "body" ];
  };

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
