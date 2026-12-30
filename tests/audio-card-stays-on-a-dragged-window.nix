{ pkgs }:

let
  python = pkgs.python3.withPackages (packages: [ packages.pywayland ]);

  scripts =
    pkgs.runCommand "audio-card-stand-in"
      {
        nativeBuildInputs = [
          python
          pkgs.pkg-config
        ];
      }
      ''
        mkdir -p $out
        python -m pywayland.scanner \
          -i ${pkgs.wayland-scanner.out}/share/wayland/wayland.xml \
             ${pkgs.wayland-protocols}/share/wayland-protocols/stable/xdg-shell/xdg-shell.xml \
             ${pkgs.wlr-protocols}/share/wlr-protocols/unstable/wlr-layer-shell-unstable-v1.xml \
          -o $out/protocols
        cp ${./audio-card-stays-on-a-dragged-window}/*.py $out/
      '';

  hyprlandConfig = pkgs.writeText "hyprland.lua" ''
    hl.monitor({ output = "", mode = "1920x1080", position = "0x0", scale = 1 })
    hl.config({ general = { border_size = 0 }, decoration = { rounding = 0, shadow = { enabled = false } } })
    hl.curve("steady", { type = "bezier", points = { { 0, 0 }, { 1, 1 } } })
    hl.animation({ leaf = "windowsMove", enabled = true, speed = 100, bezier = "steady" })
  '';

  user = "tester";
in
pkgs.testers.runNixOSTest {
  name = "audio-card-stays-on-a-dragged-window";

  nodes.machine = {
    virtualisation = {
      memorySize = 3072;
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

    systemd.tmpfiles.rules = [
      "d /home/${user}/.config 0755 ${user} users -"
      "d /home/${user}/.config/hypr 0755 ${user} users -"
      "L+ /home/${user}/.config/hypr/hyprland.lua - - - - ${hyprlandConfig}"
    ];
    programs.bash.loginShellInit = ''
      if [ "$(tty)" = /dev/tty1 ]; then
        exec start-hyprland >/tmp/hyprland.log 2>&1
      fi
    '';

    environment.systemPackages = [
      pkgs.grim
      pkgs.mpv
    ];
  };

  testScript = ''
    import json

    session_env = (
        "XDG_RUNTIME_DIR=/run/user/1000 WAYLAND_DISPLAY=wayland-1"
        " HYPRLAND_INSTANCE_SIGNATURE=$(ls /run/user/1000/hypr)"
    )

    def as_user(command, timeout=120):
        return machine.succeed(f"su - ${user} -c '{session_env} {command}' 2>&1", timeout=timeout)

    def photographs(options="", places=10):
        report = as_user(f"{options} ${python}/bin/python ${scripts}/photograph.py")
        print(report)
        lines = [line.split() for line in report.splitlines() if line.startswith(("rest", "moving"))]
        seen = [(kind, int(x), int(offset)) for kind, x, offset in lines if x != "unseen"]
        assert len(seen) > 30, "the window and card must be in the photographs"
        assert len({x for _, x, _ in seen}) > places, "the window must be photographed in different places"
        return {offset for _, _, offset in seen}

    machine.wait_for_unit("multi-user.target")
    machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl version'", timeout=120)
    as_user("mpv --no-config --vo=wlshm --title=dragged av://lavfi:color=c=magenta:s=800x600 >/tmp/mpv.log 2>&1 &")
    machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl clients' | grep -q 'title: dragged'", timeout=60)
    as_user("${python}/bin/python ${scripts}/card.py card@focused-window 20 >/tmp/card.log 2>&1 &")
    machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl layers' | grep -q card@focused-window", timeout=30)

    with subtest("the shell can tell that this Hyprland keeps a card on its window"):
        assert "layers-follow-windows" in as_user("hyprctl -j version")

    with subtest("the card is in the same place on the window in every frame while the window moves"):
        assert photographs() == {20}

    with subtest("the card stays on its window when another window takes the focus, so it never flashes on a window it does not describe"):
        as_user("mpv --no-config --vo=wlshm --title=other av://lavfi:color=c=blue:s=800x600 >/tmp/other.log 2>&1 &")
        machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl activewindow' | grep -q 'title: other'", timeout=60)
        machine.succeed("sleep 2")
        left = {client["title"]: client["at"][0] for client in json.loads(as_user("hyprctl -j clients"))}
        card = next(
            layer["x"]
            for monitor in json.loads(as_user("hyprctl -j layers")).values()
            for level in monitor["levels"].values()
            for layer in level
            if layer["namespace"] == "card@focused-window"
        )
        print(f"windows at {left}, card at {card}")
        assert left["other"] != left["dragged"], "the windows must be in different places"
        assert card - left["dragged"] == 20
        as_user("pkill -f [t]itle=other")
        machine.wait_until_succeeds(f"su - ${user} -c '{session_env} hyprctl activewindow' | grep -q 'title: dragged'", timeout=30)

    with subtest("the card stays in place while a window glides, so that every photograph shows it in motion"):
        assert photographs("GLIDE=1", places=30) == {20}

    with subtest("Hyprland is still running and never crashed"):
        as_user("hyprctl version")
        machine.fail("ls /home/${user}/.cache/hyprland/hyprlandCrashReport*")
  '';
}
