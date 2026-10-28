{ pkgs, hostConfigurations }:

let
  inherit (pkgs) lib;

  hyprSlice =
    host: slice: hostConfigurations.${host}.xdg.configFile."generated/hypr/${slice}.lua".text;
  linesWith = needle: text: text |> lib.splitString "\n" |> lib.filter (lib.hasInfix needle);
  everyAndAtLeastOne = predicate: items: items != [ ] && lib.all predicate items;
  bindCalls = text: text |> lib.splitString "hl.bind(" |> lib.drop 1;
  bindFor =
    keysym: text:
    bindCalls text |> lib.findFirst (lib.hasInfix ''"${keysym}"'') (throw "no hl.bind for ${keysym}");

  desktopMonitors = hyprSlice "GEN-DPC" "monitors";
  laptopBinds = hyprSlice "GEN-LPC" "binds-host";

  facts = {
    "GEN-DPC" = {
      "Every pinned workspace says default = true, because without it Hyprland hands each monitor the lowest unused workspace at startup" =
        linesWith "hl.workspace_rule" desktopMonitors |> everyAndAtLeastOne (lib.hasInfix "default = true");
      "The Cintiq's touch device is bound by connector, because Hyprland silently ignores desc: for touch devices" =
        linesWith "wacom-cintiq-pro-22-finger" desktopMonitors
        |> everyAndAtLeastOne (line: !(lib.hasInfix "desc:" line));
    };

    "GEN-LPC" = {
      "GEN-LPC turns off the workspace slide, because at its 60Hz the fixed-duration slide reads as a jump-cut" =
        lib.hasInfix ''leaf = "workspaces", enabled = false'' (hyprSlice "GEN-LPC" "animations");
      "Every laptop hardware key works from the lock screen, as in Hyprland's own reference config" =
        bindCalls laptopBinds |> everyAndAtLeastOne (lib.hasInfix "locked = true");
      "The laptop's toggle keys do not repeat, because a held toggle would flip state on every repeat tick" =
        [
          "XF86Display"
          "XF86RFKill"
          "XF86Bluetooth"
        ]
        |> lib.all (keysym: !(lib.hasInfix "repeating" (bindFor keysym laptopBinds)));
    };
  };
in
import ./check-facts.nix { inherit pkgs; } "host-facts" facts
