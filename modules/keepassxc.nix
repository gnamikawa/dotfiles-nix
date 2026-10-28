{ pkgs, config, ... }:
{
  programs.keepassxc = {
    package = config.lib.nixGL.wrap pkgs.keepassxc;
    enable = true;
    settings = {
      Browser = {
        Enabled = true;
        UpdateBinaryPath = false;
      };

      GUI = {
        AdvancedSettings = true;
        ApplicationTheme = "dark";
        CompactMode = true;
        HidePasswords = true;
      };
    };
  };
}
