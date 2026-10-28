# C/C++ and CUDA together, for code that compiles against both, with CUDA's host compiler as cc.
pkgs:
pkgs.mkShell {
  name = "dotfiles-cpp-cuda";
  inputsFrom = [
    (import ./cuda.nix pkgs)
    (import ./cpp.nix pkgs)
  ];
}
