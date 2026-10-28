# A Rust toolchain.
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
