{
  bleedingEdge,
  config,
  pkgs,
  vmvExtension,
  ...
}:
let
  cudaRuntime = pkgs.cudaPackages.cuda_cudart;
  blender = bleedingEdge.blender.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./input-method-events-carry-their-own-data.patch
      ./python-operators-take-input-method-text.patch
      ./mesa-vulkan-leaves-surface-color-to-its-swapchain.patch
    ];
  });
  systemExtensions =
    pkgs.runCommand "blender-system-extensions"
      {
        nativeBuildInputs = [ pkgs.unzip ];
      }
      ''
        mkdir -p "$out/system/vmv"
        unzip -q ${vmvExtension}/vmv-*.zip -d "$out/system/vmv"
      '';
  blenderWithGpuDrivers = pkgs.symlinkJoin {
    name = "blender-with-gpu-drivers";
    paths = [ blender ];
    nativeBuildInputs = [ pkgs.makeWrapper ];
    postBuild = ''
      wrapProgram $out/bin/blender \
        --prefix LD_LIBRARY_PATH : /run/opengl-driver/lib \
        --set VK_LOADER_DRIVERS_DISABLE '*lvp*' \
        --prefix NVCC_PREPEND_FLAGS ' ' -I${cudaRuntime}/include \
        --prefix PATH : ${pkgs.fontconfig.bin}/bin \
        --set BLENDER_SYSTEM_EXTENSIONS ${systemExtensions}
    '';
  };
in
{
  home.packages = [ (config.lib.nixGL.wrap blenderWithGpuDrivers) ];
}
