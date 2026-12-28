{ pkgs, bleedingEdge, ... }:
let
  systemMonitors = with pkgs; [
    htop
    bottom
  ];

  developmentTools = with pkgs; [
    nix-index
    gh
    shellcheck
    shfmt
    strace
    ltrace
  ];

  searchAndFiles = with pkgs; [
    fzf
    ripgrep
    bat
    atool
    unrar
    p7zip
    stow
    moreutils
    rsync
  ];

  structuredDataProcessors = with pkgs; [
    jq
    yq
  ];

  documentsAndPreviews = with pkgs; [
    poppler-utils
    odt2txt
    ueberzug
    libcaca
    exiftool
  ];

  terminalMultiplexers = with pkgs; [ tmux ];

  secrets = with pkgs; [ gnupg ];

  miscellaneous = with pkgs; [
    xclip
    fastfetch
    bleedingEdge.yt-dlp
  ];
in
{
  home.packages =
    systemMonitors
    ++ developmentTools
    ++ searchAndFiles
    ++ structuredDataProcessors
    ++ documentsAndPreviews
    ++ terminalMultiplexers
    ++ secrets
    ++ miscellaneous;
}
