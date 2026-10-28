# Default development environment — prepended to PATH by every interactive
# shell as a prebuilt profile (modules/default-env.nix); also exposed as
# devShells.default. Cross-language glue only; full toolchains live in the
# named language environments beside this file.
pkgs:
let
  packages = with pkgs; [
    gnumake
    python3
  ];
in
pkgs.mkShell {
  name = "dotfiles-default";
  inherit packages;
  # mkShell consumes `packages`, so the list is re-exposed for
  # modules/default-env.nix, which builds the same glue as a profile.
  passthru = { inherit packages; };
}
