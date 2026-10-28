# Go environment.
pkgs:
pkgs.mkShell {
  name = "dotfiles-go";
  packages = with pkgs; [
    go
    gopls
    delve
  ];
}
