{ pkgs, hostConfigurations }:

let
  vm = import ./clip-studio-vm.nix { inherit pkgs hostConfigurations; };

  standIn = vm.standInNamedLikeClipStudio {
    name = "clip-studio-layer-drag-stand-in";
    source = ./clip-studio-layer-drags-complete/layer-drag-stand-in.c;
  };

  python = pkgs.python3.withPackages (packages: [ packages.pywayland ]);

  virtualPointerDrag =
    pkgs.runCommand "virtual-pointer-drag"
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
             ${pkgs.wlr-protocols}/share/wlr-protocols/unstable/wlr-virtual-pointer-unstable-v1.xml \
          -o $out/protocols
        cp ${./clip-studio-layer-drags-complete/virtual-pointer-drag.py} $out/virtual-pointer-drag.py
      '';
in
pkgs.testers.runNixOSTest {
  name = "clip-studio-layer-drags-complete";

  nodes.machine = vm.machine { };

  testScript = vm.hyprlandWithWineIsReady + ''
    import json

    as_user(f"timeout 40 socat -u UNIX-CONNECT:{events_socket} - >/tmp/events.log 2>&1 &")
    as_user("wine ${standIn}/bin/CLIPStudioPaint.exe >/tmp/stand-in.log 2>&1 &")
    machine.wait_until_succeeds("grep -q 'activewindow>>clipstudiopaint.exe,layer drag stand-in main' /tmp/events.log", timeout=60)

    clients = json.loads(machine.succeed(f"su - ${vm.user} -c '{session_env} hyprctl clients -j'"))
    main = next(client for client in clients if client["title"] == "layer drag stand-in main")
    (x, y), (width, height) = main["at"], main["size"]
    layer_a = (x + width // 2, y + height * 3 // 4)
    upward_to_layer_b = -(height // 2)

    with subtest("dragging layer A onto layer B drops it there"):
        as_user(f'hyprctl dispatch "hl.dsp.cursor.move({{ x = {layer_a[0]}, y = {layer_a[1]} }})"')
        as_user(f"${python}/bin/python ${virtualPointerDrag}/virtual-pointer-drag.py 0 {upward_to_layer_b}")
        machine.wait_until_succeeds("grep -qE '^(drop|drag cancelled)' /tmp/stand-in.log", timeout=15)
        machine.succeed("tr -d '\\r' </tmp/stand-in.log >/tmp/drag-report.log")
        machine.screenshot("after-drag")

        print(machine.succeed("grep -E '^(pressed|drag|drop|released)' /tmp/drag-report.log || true"))
        print(machine.succeed("grep -E 'openwindow>>|closewindow>>|activewindow>>|urgent>>' /tmp/events.log || true"))
        machine.fail("grep -q '^drag cancelled' /tmp/drag-report.log")
        machine.succeed("grep -qx 'drop: A above B' /tmp/drag-report.log")
  '';
}
