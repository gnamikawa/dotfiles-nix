{ bleedingEdge, config, ... }:
{
  home.packages = [
    (config.lib.nixGL.wrap bleedingEdge.obsidian)
  ];
}
