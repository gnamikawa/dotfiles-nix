{
  bleedingEdge,
  config,
  pkgs,
  ...
}:
let
  cudaRuntime = pkgs.cudaPackages.cuda_cudart;
  blender = bleedingEdge.blender.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./input-method-events-carry-their-own-data.patch
      ./text-edit-mode-accepts-input-method-text.patch
    ];
  });
  blenderWithGpuDrivers = pkgs.symlinkJoin {
    name = "blender-with-gpu-drivers";
    paths = [ blender ];
    nativeBuildInputs = [ pkgs.makeWrapper ];
    postBuild = ''
      wrapProgram $out/bin/blender \
        --prefix LD_LIBRARY_PATH : /run/opengl-driver/lib \
        --set VK_LOADER_DRIVERS_DISABLE '*lvp*' \
        --prefix NVCC_PREPEND_FLAGS ' ' -I${cudaRuntime}/include
    '';
  };
in
{
  home.packages = [ (config.lib.nixGL.wrap blenderWithGpuDrivers) ];
}
