# Node.js with npm.
pkgs:
pkgs.mkShell {
  name = "dotfiles-node";
  packages = with pkgs; [
    nodejs
    yarn
  ];
}
