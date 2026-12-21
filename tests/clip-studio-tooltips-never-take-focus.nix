{ pkgs, hostConfigurations }:

let
  vm = import ./clip-studio-vm.nix { inherit pkgs hostConfigurations; };

  standIn = vm.standInNamedLikeClipStudio {
    name = "clip-studio-tooltip-stand-in";
    source = ./clip-studio-tooltips-never-take-focus/tooltip-stand-in.c;
  };
in
pkgs.testers.runNixOSTest {
  name = "clip-studio-tooltips-never-take-focus";

  nodes.machine = vm.machine { };

  testScript = vm.hyprlandWithWineIsReady + ''
    focus_stealing_variants = []

    def record_tooltip_focus(variant):
        events_log = f"/tmp/events-{variant}.log"
        as_user(f"timeout 15 socat -u UNIX-CONNECT:{events_socket} - >{events_log} 2>&1 &")
        as_user(f"wine ${standIn}/bin/CLIPStudioPaint.exe {variant} >/tmp/stand-in-{variant}.log 2>&1 &")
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
