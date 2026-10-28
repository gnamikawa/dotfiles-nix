{ pkgs }:

let
  checkScript = ''
    export BASHRC=${../assets/home/.bashrc}
    export SESSION_LOCK_RUN_SH=${../assets/home/.config/ags/lock/run.sh}
    export CLIP_STUDIO_LAUNCHER_SH=${../modules/clip-studio/clip-studio-paint.sh}
    export NEOVIM_OPTIONS_LUA=${../assets/home/.config/nvim/lua/config/options.lua}
    export PATH=${
      pkgs.lib.makeBinPath [
        pkgs.git
        pkgs.gnused
        pkgs.coreutils
        pkgs.findutils
        pkgs.neovim
      ]
    }:$PATH
    ${pkgs.bats}/bin/bats --print-output-on-failure ${./shell}
    touch "$out"
  '';
in
pkgs.runCommand "shell-scripts" { } checkScript
