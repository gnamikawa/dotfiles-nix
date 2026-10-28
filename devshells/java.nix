# A JDK, which includes the Java runtime.
pkgs:
pkgs.mkShell {
  name = "dotfiles-java";
  packages = with pkgs; [
    jdk
  ];
}
