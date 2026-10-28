# Rust environment.
pkgs:
pkgs.mkShell {
  name = "dotfiles-rust";
  packages = with pkgs; [
    rustc
    cargo
    clippy
    rustfmt
    rust-analyzer
  ];
}
