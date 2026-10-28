{
  pkgs,
  lib,
  osConfig ? { },
  ...
}:
{
  home.packages = lib.optionals (lib.attrByPath [ "hardware" "nvidia" "enabled" ] false osConfig) (
    with pkgs;
    [
      cudatoolkit
      nvtopPackages.full
      gperftools
    ]
  );
}
