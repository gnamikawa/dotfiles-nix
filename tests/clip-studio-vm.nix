{ pkgs, hostConfigurations }:

let
  inherit (pkgs) lib;

  config = hostConfigurations.GEN-DPC;

  wineForClipStudio =
    config.home.packages
    |> builtins.filter (package: lib.hasPrefix "wine" (lib.getName package))
    |> builtins.head;

  slices = [
    "theme"
    "monitors"
    "env"
    "animations"
    "binds-host"
  ];

  home = pkgs.runCommand "clip-studio-vm-home" { } (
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
{
  inherit user;

  standInNamedLikeClipStudio =
    { name, source }:
    pkgs.pkgsCross.mingwW64.stdenv.mkDerivation {
      inherit name;
      src = source;
      dontUnpack = true;
      buildPhase = "$CC -O2 -static -mwindows -o CLIPStudioPaint.exe $src -lcomctl32";
      installPhase = "install -Dm755 CLIPStudioPaint.exe $out/bin/CLIPStudioPaint.exe";
    };

  machine =
    {
      extraPackages ? [ ],
    }:
    {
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
      ]
      ++ extraPackages;
    };

  hyprlandWithWineIsReady = ''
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
  '';
}
