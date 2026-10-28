# Java environment (jdk includes the runtime).
pkgs:
pkgs.mkShell {
  name = "dotfiles-java";
  packages = with pkgs; [
    jdk
  ];
}
