{ pkgs, hostConfigurations }:

let
  inherit (pkgs) lib;

  config = hostConfigurations.GEN-DPC;

  wineForClipStudio =
    config.home.packages
    |> builtins.filter (package: lib.hasPrefix "wine" (lib.getName package))
    |> builtins.head;

  standInWithClipStudiosWindowClass = pkgs.pkgsCross.mingwW64.stdenv.mkDerivation {
    name = "clip-studio-tooltip-stand-in";
    src = ./clip-studio-tooltips-never-take-focus;
    dontConfigure = true;
    buildPhase = "$CC -O2 -static -mwindows -o CLIPStudioPaint.exe tooltip-stand-in.c -lcomctl32";
    installPhase = "install -Dm755 CLIPStudioPaint.exe $out/bin/CLIPStudioPaint.exe";
  };

  slices = [
    "theme"
    "monitors"
    "env"
    "animations"
    "binds-host"
  ];

  home = pkgs.runCommand "tooltip-test-home" { } (
    ''
      mkdir -p $out/.config/generated/hypr
      cp -r ${../assets/home/.config/hypr} $out/.config/hypr
    ''
    + lib.concatMapStrings (
      slice:
      let
        file = pkgs.writeText "${slice}.lua" config.xdg.configFile."generated/hypr/${slice}.lua".text;
      in
      "cp ${file} $out/.config/generated/hypr/${slice}.lua\n"
    ) slices
  );

  user = "tester";
in
pkgs.testers.runNixOSTest {
  name = "clip-studio-tooltips-never-take-focus";

  nodes.machine = {
    virtualisation = {
      memorySize = 4096;
      cores = 4;
      qemu.options = [
        "-vga none"
        "-device virtio-gpu-pci,xres=1920,yres=1080"
      ];
    };

    hardware.graphics.enable = true;
    programs.hyprland.enable = true;

    users.users.${user} = {
      isNormalUser = true;
      password = "";
    };
    services.getty.autologinUser = user;

    systemd.tmpfiles.rules = [ "C+ /home/${user}/.config - ${user} users - ${home}/.config" ];
    programs.bash.loginShellInit = ''
      if [ "$(tty)" = /dev/tty1 ]; then
        exec start-hyprland >/tmp/hyprland.log 2>&1
      fi
    '';

    environment.systemPackages = [
      pkgs.socat
      wineForClipStudio
    ];
  };

  testScript = ''
    session_env = (
        "XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-1 DISPLAY=:0"
        " HYPRLAND_INSTANCE_SIGNATURE=$(ls /run/user/1000/hypr)"
        " WINEDLLOVERRIDES=mscoree,mshtml,winemenubuilder.exe=d"
    )
    events_socket = "/run/user/1000/hypr/$(ls /run/user/1000/hypr)/.socket2.sock"

    def as_user(command, timeout=300):
        return machine.succeed(f"su - ${user} -c '{session_env} {command}' 2>&1", timeout=timeout)

    machine.wait_for_unit("multi-user.target")
    machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl version'", timeout=120)
    as_user("wineboot -i && wineserver -w", timeout=600)

    focus_stealing_variants = []

    def record_tooltip_focus(variant):
        events_log = f"/tmp/events-{variant}.log"
        as_user(f"timeout 15 socat -u UNIX-CONNECT:{events_socket} - >{events_log} 2>&1 &")
        as_user(f"wine ${standInWithClipStudiosWindowClass}/bin/CLIPStudioPaint.exe {variant} >/tmp/stand-in-{variant}.log 2>&1 &")
        machine.wait_until_succeeds(f"grep -q 'activewindow>>clipstudiopaint.exe,tooltip stand-in main' {events_log}", timeout=60)
        machine.wait_until_succeeds("! pgrep -x socat", timeout=30)
        events = machine.succeed(f"grep -E 'openwindow>>|closewindow>>|activewindow>>' {events_log} || true")
        print(events)
        as_user("wineserver -k || true")

        machine.succeed(f"grep -q 'popup visible: 1' /tmp/stand-in-{variant}.log")
        opened_untitled = [line for line in events.splitlines() if line.startswith("openwindow>>") and line.endswith(",")]
        focused_untitled = [line for line in events.splitlines() if line.startswith("activewindow>>") and line.endswith(",")]
        print(f"{variant}: untitled windows opened {len(opened_untitled)}, focused {len(focused_untitled)}")
        if focused_untitled:
            focus_stealing_variants.append(variant)

    for variant in ["show", "show-no-activate", "tooltip-control"]:
        with subtest(f"a tooltip shown with {variant} becomes visible"):
            record_tooltip_focus(variant)

    assert not focus_stealing_variants, f"Hyprland focused Clip Studio's untitled tooltip for: {focus_stealing_variants}"
  '';
}
