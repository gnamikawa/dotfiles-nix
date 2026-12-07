{ pkgs, blender }:

let
  otherDriverDirectory = pkgs.runCommand "a-vulkan-driver-that-is-not-lavapipe" { } ''
    mkdir -p "$out/share/vulkan/icd.d"
    cp ${pkgs.mesa}/share/vulkan/icd.d/lvp_icd.x86_64.json \
      "$out/share/vulkan/icd.d/stand_in_for_a_gpu_icd.x86_64.json"
  '';
  listDevices =
    dataDirectories:
    "env -u VK_DRIVER_FILES -u VK_ICD_FILENAMES -u VK_ADD_DRIVER_FILES -u VK_LOADER_DRIVERS_DISABLE XDG_DATA_DIRS=${dataDirectories} ${blender}/bin/blender --gpu-backend vulkan --gpu-device help 2>&1";
  checkScript = ''
    export HOME="$TMPDIR"

    ${listDevices "${pkgs.mesa}/share"} | tee lavapipe-only
    if grep -qi llvmpipe lavapipe-only; then
      echo "Blender offers llvmpipe, Mesa's CPU Vulkan driver, which crashes it on Wayland."
      exit 1
    fi

    ${listDevices "${otherDriverDirectory}/share"} | tee other-driver
    if ! grep -qi llvmpipe other-driver; then
      echo "Blender ignored a Vulkan driver that is not lavapipe, so hosts without that one vendor's driver lose Vulkan."
      exit 1
    fi

    touch "$out"
  '';
in
pkgs.runCommand "blender-never-offers-mesas-cpu-vulkan-driver" { } checkScript
