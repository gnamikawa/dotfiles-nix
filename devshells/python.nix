# One Python interpreter that can import pip and virtualenv.
pkgs:
pkgs.mkShell {
  name = "dotfiles-python";
  packages = [
    (pkgs.python3.withPackages (
      ps: with ps; [
        pip
        virtualenv
      ]
    ))
  ];
}
