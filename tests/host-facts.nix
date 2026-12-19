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
  desktopUdiskieRules = hostConfigurations."GEN-DPC".services.udiskie.settings.device_config or [ ];
  udiskieMountsAtLogin =
    uuid:
    desktopUdiskieRules
    |> lib.any (rule: rule.id_uuid or null == uuid && rule.ignore == false && rule.automount == true);
  laptopBinds = hyprSlice "GEN-LPC" "binds-host";

  installsClipStudio =
    host:
    hostConfigurations.${host}.home.packages
    |> lib.any (package: lib.getName package == "clip-studio-paint");
  clipStudioWinePatches =
    hostConfigurations."GEN-DPC".home.packages
    |> lib.filter (
      package: (package.meta.priority or 5) < 5 && lib.hasPrefix "wine" (lib.getName package)
    )
    |> lib.concatMap (package: package.patches or [ ])
    |> map (patch: patch |> toString |> baseNameOf);
  hasWinePatch = name: clipStudioWinePatches |> lib.any (lib.hasSuffix name);
  clipStudioLinkTargets =
    hostConfigurations."GEN-DPC".home.file
    |> lib.filterAttrs (target: _: lib.hasInfix "wineprefixes/clipstudio" target)
    |> lib.mapAttrsToList (_: file: file.source.buildCommand);

  facts = {
    "GEN-DPC" = {
      "Every pinned workspace says default = true, because without it Hyprland hands each monitor the lowest unused workspace at startup" =
        linesWith "hl.workspace_rule" desktopMonitors |> everyAndAtLeastOne (lib.hasInfix "default = true");
      "The Cintiq's touch device follows whichever connector the Cintiq is on, because Hyprland ignores desc: for touch devices and the monitors change slots" =
        (
          linesWith "wacom-cintiq-pro-22-finger" desktopMonitors
          |> everyAndAtLeastOne (lib.hasInfix "output = monitor.name")
        )
        && lib.hasInfix ''hl.on("monitor.added", bindCintiqTouchToItsConnector)'' desktopMonitors;
      "Clip Studio Paint is installed on the desktop, because it is the host with the pen tablet" =
        installsClipStudio "GEN-DPC";
      "Wine reports the pen tip as Wintab button 0 from each X event, because the X button bitmap numbers from 1 and queried state lags behind the event" =
        hasWinePatch "wintab-buttons-follow-events.patch";
      "Wine reports no pressure while the tip is up, because Hyprland drops the final pressure that comes with a quick lift and XWayland repeats the last value while hovering" =
        hasWinePatch "wintab-hover-has-no-pressure.patch";
      "Wine's default tablet context covers the whole desktop, because XWayland scales tablet coordinates to the whole X screen, not the primary monitor" =
        hasWinePatch "wintab-system-area-is-whole-desktop.patch";
      "Wine leaves a layered window unmapped while its alpha is zero, because Windows shows such a window as nothing and Clip Studio keeps several open as invisible helpers" =
        hasWinePatch "transparent-layered-windows-stay-unmapped.patch";
      "Wine does not reload host fonts from the registry, because a font loaded that way counts as present after the host drops it, so Clip Studio's short font list would never take effect" =
        hasWinePatch "host-fonts-are-not-reloaded-from-the-registry.patch";
      "The Program Files SSD and the Steam drive mount at login, because udiskie leaves an internal disk's partitions alone unless a rule names them" =
        udiskieMountsAtLogin "507E32D47E32B318" && udiskieMountsAtLogin "524C612E40789B22";
      "Clip Studio's settings folders link to the repository, so a setting changed in the app is a change in git" =
        clipStudioLinkTargets
        |> everyAndAtLeastOne (lib.hasInfix "repositories/dotfiles-nix/assets/clip-studio/");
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
      "The laptop leaves out Clip Studio Paint, because it has no pen tablet" =
        !(installsClipStudio "GEN-LPC");
    };
  };
in
import ./check-facts.nix { inherit pkgs; } "host-facts" facts
