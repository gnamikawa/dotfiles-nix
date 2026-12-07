{
  bleedingEdge,
  config,
  pkgs,
  vmv,
  ...
}:
let
  cudaRuntime = pkgs.cudaPackages.cuda_cudart;
  blender = bleedingEdge.blender.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./input-method-events-carry-their-own-data.patch
      ./text-edit-mode-accepts-input-method-text.patch
      ./python-operators-take-input-method-text.patch
    ];
  });
  blenderWithVmvPackages = blender.withPackages (python-packages: [
    python-packages.fonttools
    python-packages.uharfbuzz
  ]);
  vmvScripts = pkgs.runCommand "vmv-blender-scripts" { } ''
    mkdir -p "$out/startup"
    cp -r ${vmv}/vmv "$out/startup/vmv"
  '';
  blenderWithGpuDrivers = pkgs.symlinkJoin {
    name = "blender-with-gpu-drivers";
    paths = [ blenderWithVmvPackages ];
    nativeBuildInputs = [ pkgs.makeWrapper ];
    postBuild = ''
      wrapProgram $out/bin/blender \
        --prefix LD_LIBRARY_PATH : /run/opengl-driver/lib \
        --set VK_LOADER_DRIVERS_DISABLE '*lvp*' \
        --prefix NVCC_PREPEND_FLAGS ' ' -I${cudaRuntime}/include \
        --prefix PATH : ${pkgs.fontconfig.bin}/bin \
        --prefix BLENDER_SYSTEM_SCRIPTS : ${vmvScripts}
    '';
  };
in
{
  home.packages = [ (config.lib.nixGL.wrap blenderWithGpuDrivers) ];
}
