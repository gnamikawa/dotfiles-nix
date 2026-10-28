# Node.js environment (npm ships with nodejs).
pkgs:
pkgs.mkShell {
  name = "dotfiles-node";
  packages = with pkgs; [
    nodejs
    yarn
  ];
}
