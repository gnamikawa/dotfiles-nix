{
  pkgs,
  genericConfiguration,
  hostConfigurations,
}:

let
  inherit (pkgs) lib;

  slices = [
    "theme"
    "monitors"
    "env"
    "animations"
    "binds-host"
  ];

  copySlice =
    config: slice:
    let
      sliceFile = pkgs.writeText "${slice}.lua" config.xdg.configFile."generated/hypr/${slice}.lua".text;
    in
    "cp ${sliceFile} $out/.config/generated/hypr/${slice}.lua\n";

  fakeHome =
    name: config:
    let
      buildScript = ''
        mkdir -p $out/.config/generated/hypr
        ln -s ${../assets/home/.config/hypr} $out/.config/hypr
      ''
      + lib.concatMapStrings (copySlice config) slices;
    in
    pkgs.runCommand "hyprland-home-${name}" { } buildScript;

  busted = pkgs.lua54Packages.busted;

  checkScript = ''
    export HOME="$TMPDIR"
    export HYPR_HOME_GENERIC=${fakeHome "generic" genericConfiguration}
    export HYPR_HOME_GEN_DPC=${fakeHome "GEN-DPC" hostConfigurations.GEN-DPC}
    export HYPR_HOME_GEN_LPC=${fakeHome "GEN-LPC" hostConfigurations.GEN-LPC}
    export AGS_SYSTEM_MENU_TS=${../assets/home/.config/ags/common/system-menu.ts}
    cd ${./hyprland}
    ${busted}/bin/busted --lpath='./?.lua' --output=utfTerminal .
    touch "$out"
  '';
in
pkgs.runCommand "hyprland-config" { } checkScript
