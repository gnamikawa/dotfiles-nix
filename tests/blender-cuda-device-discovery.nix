{ pkgs, blender }:

let
  cudaDriverShim = pkgs.stdenv.mkDerivation {
    pname = "blender-cuda-driver-shim";
    version = "1";
    dontUnpack = true;
    buildPhase = ''
      $CC -shared -fPIC -o libcuda.so ${./blender-cuda-driver-shim.c}
    '';
    installPhase = ''
      install -Dm555 libcuda.so $out/lib/libcuda.so
      ln -s libcuda.so $out/lib/libcuda.so.1
    '';
  };
in
pkgs.runCommand "blender-cuda-device-discovery" { } ''
  mkdir -p fake-bin
  printf '#!/bin/sh\nprintf "Cuda compilation tools, release 12.9, V12.9.79\\n"\n' > fake-bin/nvcc
  chmod +x fake-bin/nvcc
  export LD_LIBRARY_PATH=${cudaDriverShim}/lib
  export PATH="$PWD/fake-bin:${pkgs.which}/bin:$PATH"
  ${blender}/bin/blender --background --factory-startup --python-exit-code 1 --python ${./blender-cuda-access.py} > blender.log 2>&1 || {
    cat blender.log
    exit 1
  }
  cat blender.log
  touch "$out"
''
