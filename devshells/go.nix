# A Go toolchain.
pkgs:
pkgs.mkShell {
  name = "dotfiles-go";
  packages = with pkgs; [
    go
    gopls
    delve
  ];
}
