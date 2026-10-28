{ pkgs, config }:

let
  inherit (pkgs) lib;

  kittyConfig = config.programs.kitty.extraConfig;
  unitSetting =
    value:
    value
    |> lib.toList
    |> map toString
    |> lib.concatStringsSep " ";
  discordService = config.systemd.user.services.discord.Service |> lib.mapAttrs (_: unitSetting);
  discordUnit = config.systemd.user.services.discord.Unit |> lib.mapAttrs (_: unitSetting);

  toolchainNames = [
    "gcc"
    "clang"
    "clang-wrapper"
    "rustc"
    "cargo"
    "go"
    "nodejs"
    "python3"
    "lua"
    "luarocks"
    "openjdk"
  ];
  ambientToolchains =
    config.home.packages
    |> lib.filter (package: (package.outputName or "out") == "out")
    |> map lib.getName
    |> lib.filter (name: builtins.elem name toolchainNames);

  facts = {
    "ambient layer" = {
      "No compiler or language runtime is ambient, because those belong to development environments" =
        ambientToolchains == [ ];
    };

    "default development environment" = {
      "Only the first interactive shell in a process tree adds the default development environment, so a project that shadowed or dropped it keeps that arrangement in subshells" =
        lib.hasInfix ''if [ -z "''${DEFAULT_DEV_ENV-}" ]'' config.programs.bash.initExtra;
      "A project drops the default development environment with one .envrc line, drop_default_env" =
        lib.hasInfix "drop_default_env()" config.programs.direnv.stdlib;
    };

    discord = {
      "Discord starts minimized, so its main window never opens at login" =
        lib.hasSuffix "--start-minimized" discordService.ExecStart;
      "Discord is killed before every start and on every stop, because Flatpak runs it outside the unit and a new start would hand over to the old Discord and open its window" =
        lib.hasInfix "flatpak kill" discordService.ExecStartPre
        && discordService.ExecStop == discordService.ExecStartPre;
      "Killing Discord before a start tolerates there being nothing to kill, which is the normal case at login" =
        lib.hasPrefix "-" discordService.ExecStartPre;
      "Discord retries a failed launch, because Flatpak sometimes refuses to start it while login is still mounting things, but stays quit after a kill (exit 137)" =
        discordService.Restart == "on-failure" && discordService.RestartPreventExitStatus == "137";
      "A host without the Discord Flatpak skips the unit instead of failing it" =
        lib.hasSuffix "com.discordapp.Discord" discordUnit.ConditionPathExists;
    };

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

    fcitx5 = {
      "The fcitx5 autostart entry is hidden, because it races fcitx5-daemon.service and the loser exits with \"Is there another fcitx already running?\"" =
        lib.hasInfix "Hidden=true" config.xdg.configFile."autostart/org.fcitx.Fcitx5.desktop".text;
    };

    neovim = {
      "Neovim runs inside an FHS environment, because Mason, luarocks and treesitter install prebuilt binaries that need the standard /lib64 loader" =
        config.home.packages |> lib.any (package: lib.getName package == "nvim" && package ? env);
    };

    qt = {
      "Qt follows the GTK theme through the gtk3 platform theme, so Qt apps need no styling of their own" =
        config.qt.platformTheme.name == "gtk3";
    };

    theme = {
      "XDG user directories still set their session variables, because Home Manager 26.05 warns about its changed default otherwise" =
        config.xdg.userDirs.setSessionVariables;
      "Java windows are told the window manager does not reparent, because Java windows misbehave under tiling window managers otherwise" =
        config.home.sessionVariables._JAVA_AWT_WM_NONREPARENTING == "1";
    };

    hyprland = {
      "Every host slice the Hyprland config dofile's exists, so a setup without a host directory still loads" =
        [
          "monitors"
          "env"
          "animations"
          "binds-host"
        ]
        |> lib.all (slice: config.xdg.configFile ? "generated/hypr/${slice}.lua");
    };

    "session lock" = {
      "The session lock never restarts itself, so a dead locker stays fail-closed until you recover it from a TTY" =
        unitSetting config.systemd.user.services.genzo-session-lock.Service.Restart == "no";
      "The session lock starts only on demand, through genzo-lock" =
        !(config.systemd.user.services.genzo-session-lock ? Install)
        || (config.systemd.user.services.genzo-session-lock.Install.WantedBy or [ ]) == [ ];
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
