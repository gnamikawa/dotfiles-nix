{ pkgs }:

let
  checkScript = ''
    export BASHRC=${../assets/home/.bashrc}
    export SESSION_LOCK_RUN_SH=${../assets/home/.config/ags/lock/run.sh}
    export CLIP_STUDIO_LAUNCHER_SH=${../modules/clip-studio/clip-studio-paint.sh}
    export IPHONE_AUDIO_SH=${../modules/iphone-audio/iphone-audio.sh}
    export NEOVIM_OPTIONS_LUA=${../assets/home/.config/nvim/lua/config/options.lua}
    export CLIP_STUDIO_PAINT_CONFIG=${../assets/clip-studio/CELSYSUserData/CELSYS/CLIPStudioPaintVer1_5_0/Preference/Config.sqlite}
    export PATH=${
      pkgs.lib.makeBinPath [
        pkgs.git
        pkgs.gnused
        pkgs.coreutils
        pkgs.findutils
        pkgs.neovim
        pkgs.sqlite
      ]
    }:$PATH
    ${pkgs.shellcheck}/bin/shellcheck --shell=bash --exclude=SC2154 "$CLIP_STUDIO_LAUNCHER_SH"
    ${pkgs.bats}/bin/bats --print-output-on-failure ${./shell}
    touch "$out"
  '';
in
pkgs.runCommand "shell-scripts" { } checkScript
