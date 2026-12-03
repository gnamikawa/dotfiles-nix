{
  bleedingEdge,
  config,
  ...
}:
let
  blender = bleedingEdge.blender.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./input-method-events-carry-their-own-data.patch
      ./text-edit-mode-accepts-input-method-text.patch
    ];
  });
in
{
  home.packages = [ (config.lib.nixGL.wrap blender) ];
}
