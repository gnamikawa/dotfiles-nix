# The cross-language glue every interactive shell starts with. `passthru.packages` lists it.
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
  passthru = { inherit packages; };
}
