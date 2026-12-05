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
  blenderWithCudaLibrary = pkgs.symlinkJoin {
    name = "blender-with-cuda-library";
    paths = [ blender ];
    nativeBuildInputs = [ pkgs.makeWrapper ];
    postBuild = ''
      wrapProgram $out/bin/blender --run '
        export LD_LIBRARY_PATH="/run/opengl-driver/lib''${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
        export VK_DRIVER_FILES="/run/opengl-driver/share/vulkan/icd.d/nvidia_icd.json"
        export NVCC_PREPEND_FLAGS="-I${cudaRuntime}/include''${NVCC_PREPEND_FLAGS:+ $NVCC_PREPEND_FLAGS}"
      '
    '';
  };
in
{
  home.packages = [ (config.lib.nixGL.wrap blenderWithCudaLibrary) ];
}
