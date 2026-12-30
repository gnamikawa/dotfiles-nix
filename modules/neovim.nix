{ pkgs, config, ... }:
let
  neovimWithLazyVimProviders = pkgs.neovim.override {
    withPython3 = true;
    withRuby = true;
    withNodeJs = true;
  };

  masonBuildToolchains = with pkgs; [
    go
    cargo
    clang
    nodejs_24
    luarocks
    lua5_1
  ];

  nvim-fhs = pkgs.buildFHSEnv {
    name = "nvim";
    targetPkgs =
      pkgs:
      masonBuildToolchains
      ++ (with pkgs; [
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
      ]);
    runScript = "nvim";
  };
in
{
  home.sessionVariables = {
    EDITOR = "nvim";
  };
  home.file.".local/share/neovim-types".source = "${pkgs.neovim-unwrapped}/share/nvim/runtime/lua";

  home.packages = with pkgs; [
    nvim-fhs
    unzip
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
    sqlite
    lazygit
    tree-sitter
  ];
}
