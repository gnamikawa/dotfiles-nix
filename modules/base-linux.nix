{ pkgs, bleedingEdge, ... }:
let
  coreGnuUserspace = with pkgs; [
    coreutils
    findutils
    gnugrep
    gnused
    gawk
    diffutils
  ];

  shellUtilities = with pkgs; [
    bash
    less
    which
    tree
  ];

  processAndSystemTools = with pkgs; [
    procps
    psmisc
    util-linux
    sysstat
  ];

  networking = with pkgs; [
    iproute2
    iputils
    inetutils
    netcat
    traceroute
    wget
    curl
    bind
    whois
  ];

  compressionAndArchives = with pkgs; [
    gzip
    bzip2
    xz
    zip
    unzip
    cpio
    gnutar
  ];

  filesystemsAndDisks = with pkgs; [
    e2fsprogs
    dosfstools
    parted
    hdparm
    usbutils
    lsof
  ];

  editorsAndText = with pkgs; [
    vim
    ed
    patch
    vscode
    (bleedingEdge.claude-code.override {
      manifest = pkgs.lib.importJSON ./claude-code/manifest.zst.json;
    })
    codex
  ];

  miscellaneous = with pkgs; [
    bc
    time
    man-db
  ];

  guideCompatibilityTools = with pkgs; [
    perl
    dash
    diffstat
    patchutils
  ];
in
{
  home.packages =
    coreGnuUserspace
    ++ shellUtilities
    ++ processAndSystemTools
    ++ networking
    ++ compressionAndArchives
    ++ filesystemsAndDisks
    ++ editorsAndText
    ++ miscellaneous
    ++ guideCompatibilityTools;
}
