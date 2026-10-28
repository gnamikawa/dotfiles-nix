{ pkgs, config, ... }:
let
  neovimWithLazyVimProviders = pkgs.neovim.override {
    withPython3 = true;
    withRuby = true;
    withNodeJs = true;
  };

  nvim-fhs = pkgs.buildFHSEnv {
    name = "nvim";
    targetPkgs =
      pkgs: with pkgs; [
        neovimWithLazyVimProviders
        icu
        stdenv.cc.cc.lib
        zlib
        openssl
        curl
        expat
        sqlite
        glibc
        libxml2
        libxcrypt
      ];
    runScript = "nvim";
  };
in
{
  home.sessionVariables = {
    EDITOR = "nvim";
  };
  home.packages = with pkgs; [
    nvim-fhs
    go
    cargo
    clang
    nodejs_24
    unzip
    luarocks
    fzf
    ripgrep
    ghostscript
    mermaid-cli
    tectonic
    tetex
    (config.lib.nixGL.wrap kitty)
    (config.lib.nixGL.wrap wezterm)
    (config.lib.nixGL.wrap ghostty)
    fd
    lua5_1
    sqlite
    lazygit
    tree-sitter
  ];
}
