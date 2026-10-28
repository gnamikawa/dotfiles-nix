# The CUDA toolkit with the host compiler its nvcc accepts.
pkgs:
pkgs.mkShell {
  name = "dotfiles-cuda";
  packages = with pkgs; [
    cudaPackages.cudatoolkit
    cudaPackages.backendStdenv.cc
    gnumake
  ];
}
