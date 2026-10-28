{
  pkgs,
  config,
  lib,
  constants,
  ...
}:

let
  hyprlandRgb = color: "rgb(${lib.removePrefix "#" color})";
in
{
  home.packages = [ (config.lib.nixGL.wrap pkgs.hyprland) ];

  xdg.configFile."generated/hypr/theme.lua".text = ''
    borderActive    = "${hyprlandRgb constants.theme.dark.border.active.gray}"
    borderDefault   = "${hyprlandRgb constants.theme.dark.border.default.gray}"

    slurpBackground = "#${lib.removePrefix "#" constants.palette.black}00"
    slurpBorder     = "#${lib.removePrefix "#" constants.palette.white}ff"
    slurpSelection  = "#${lib.removePrefix "#" constants.theme.dark.border.active.blue}55"
  '';

  xdg.configFile."generated/hypr/monitors.lua".text = lib.mkDefault "";
  xdg.configFile."generated/hypr/env.lua".text = lib.mkDefault "";
  xdg.configFile."generated/hypr/animations.lua".text = lib.mkDefault "";
  xdg.configFile."generated/hypr/binds-host.lua".text = lib.mkDefault "";
}
