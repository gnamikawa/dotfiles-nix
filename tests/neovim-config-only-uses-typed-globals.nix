{ pkgs, config }:

let
  installedTypes = "${config.home.homeDirectory}/.local/share/neovim-types";
  types = config.home.file.".local/share/neovim-types".source;
  buildInputs.nativeBuildInputs = [ pkgs.lua-language-server ];
  runCheck = ''
    export HOME="$TMPDIR"
    cp -r --no-preserve=mode ${../assets/home/.config/nvim} nvim
    substituteInPlace nvim/.luarc.json --replace-fail ${installedTypes} ${types}
    lua-language-server --check="$PWD/nvim" --configpath="$PWD/nvim/.luarc.json" \
      --checklevel=Warning --logpath="$TMPDIR/log"
    touch "$out"
  '';
in
pkgs.runCommand "neovim-config-only-uses-typed-globals" buildInputs runCheck
