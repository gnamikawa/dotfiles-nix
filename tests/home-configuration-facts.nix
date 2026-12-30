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
  declaredFlatpak =
    appId: config.services.flatpak.packages |> lib.findFirst (package: package.appId == appId) null;
  discordFlatpak = declaredFlatpak "com.discordapp.Discord";
  opentoonzFlatpak = declaredFlatpak "io.github.OpenToonz";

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

    audio = {
      "WirePlumber forgets which output an app last used, because it remembers one per app, so moving one Firefox window would pin every later tab to that output even after the default changes" =
        lib.hasInfix "node.stream.restore-target = false" (
          config.xdg.configFile."wireplumber/wireplumber.conf.d/50-streams-follow-the-default.conf".text or ""
        );
    };

    "pairing card" = {
      "Blueman's own pairing agent is off, because the AGS shell answers pairing requests, and Blueman would ask through a notification that shows no buttons" =
        lib.hasInfix "'!AuthAgent'" (toString config.dconf.settings."org/blueman/general".plugin-list);
    };

    "notification stack" = {
      "No other notification program is installed, because only one can own notifications and the AGS shell would lose the race for them" =
        !config.services.mako.enable && !config.services.dunst.enable;
      "Astal's notification service keeps no timers, because it reuses the timer of a message for the one that replaces it and closes the new one early, so the shell times messages itself" =
        config.dconf.settings."io/astal/notifd".ignore-timeout;
      "Apps are told that notifications are plain text without buttons, so none waits for an answer you have no way to give (the key is misspelled in Astal itself)" =
        lib.hasInfix "['body']" (toString config.dconf.settings."io/astal/notifd".server-capabilites);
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
      "Discord starts after the Flatpak install service, so the two never run Flatpak at the same moment and a fresh machine has Discord installed before its unit looks for it" =
        lib.hasInfix "flatpak-managed-install.service" discordUnit.After;
    };

    flatpak = {
      "Neither a rebuild nor a timer updates an installed Flatpak, because an app changes only through a pin in this config or by updating itself" =
        !config.services.flatpak.update.onActivation && !config.services.flatpak.update.auto.enable;
      "Discord has no pin, because it updates itself and Discord's servers decide which version works" =
        discordFlatpak != null && discordFlatpak.commit == null;
      "OpenToonz is pinned to a commit, because it does not update itself and a rebuild should download nothing until the pin changes" =
        opentoonzFlatpak != null && opentoonzFlatpak.commit != null;
      "OpenToonz gets the Wayland socket, because under XWayland the NVIDIA driver gives it no OpenGL context and its main window never appears" =
        builtins.elem "wayland"
          config.services.flatpak.overrides.settings."io.github.OpenToonz".Context.sockets;
      "Flatpak apps and remotes this config does not declare are removed, because the config owns the whole user Flatpak installation" =
        config.services.flatpak.uninstallUnmanaged;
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

    firefox = {
      "userChrome leaves #main-button alone, because it is the inner button of every moz-button, and hiding it removes Allow and Block from permission prompts" =
        !(lib.hasInfix "#main-button" config.programs.firefox.profiles.minimal.userChrome);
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

    drives = {
      "udiskie mounts every drive at login and when one is plugged in, so drives show up under /media without an fstab entry, as on Debian or Ubuntu" =
        config.services.udiskie.enable && config.services.udiskie.automount;
      "udiskie runs without a tray icon, because the session has no tray.target and the unit requires it and would fail to start otherwise" =
        config.services.udiskie.tray == "never";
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
in
import ./check-facts.nix { inherit pkgs; } "home-configuration-facts" facts
