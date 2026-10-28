{ pkgs, config }:

let
  inherit (pkgs) lib;

  kittyConfig = config.programs.kitty.extraConfig;

  facts = {
    direnv = {
      "No module declares a Nix registry entry, because ~/.config/nix is a whole-directory asset and its registry.json holds the dotfiles alias that .envrc files use" =
        config.nix.registry == { };
    };

    gtk = {
      "GTK 4 leaves out prefer-dark-theme, because libadwaita warns on every start when it is set" =
        !(config.gtk.gtk4.extraConfig ? gtk-application-prefer-dark-theme);
      "GTK 4 reaches dark mode through the dconf color-scheme, because it ignores prefer-dark-theme" =
        config.dconf.settings."org/gnome/desktop/interface".color-scheme == "prefer-dark";
      "GTK 4 is pinned to the GTK 3 theme, because Home Manager 26.05 warns about its changed default otherwise" =
        config.gtk.gtk4.theme == config.gtk.theme;
    };

    kitty = {
      "kitty forgets its window size, because under Hyprland a tiled kitty saves itself as maximized and every new window then opens maximized" =
        config.programs.kitty.settings.remember_window_size == "no";
      "kitty drag-selects with Alt held, because the AGS Alt-hold peek would otherwise swallow the drag" =
        lib.hasInfix "mouse_map alt+left press ungrabbed mouse_selection normal" kittyConfig;
    };
  };

  brokenFacts =
    facts
    |> lib.mapAttrsToList (
      group: groupFacts:
      groupFacts
      |> lib.filterAttrs (_: holds: !holds)
      |> lib.attrNames
      |> map (fact: "${group}: ${fact}")
    )
    |> lib.flatten;

  report = lib.concatMapStrings (fact: "echo ${lib.escapeShellArg fact}\n") brokenFacts;

  checkScript =
    if brokenFacts == [ ] then
      ''touch "$out"''
    else
      ''
        echo "These facts about the home configuration no longer hold:"
        ${report}
        exit 1
      '';
in
pkgs.runCommand "home-configuration-facts" { } checkScript
