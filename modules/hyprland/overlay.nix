final: prev: {
  hyprland = prev.hyprland.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [ ./text-input-v3-clears-a-composition-explicitly.patch ];
  });
}
