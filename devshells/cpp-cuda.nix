# C/C++ plus CUDA, pre-merged because the two must compile against each
# other's libraries. cuda listed first so its pinned gcc wins PATH order over
# cpp's.
pkgs:
pkgs.mkShell {
  name = "dotfiles-cpp-cuda";
  inputsFrom = [
    (import ./cuda.nix pkgs)
    (import ./cpp.nix pkgs)
  ];
}
