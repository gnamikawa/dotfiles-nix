final: prev: {
  hyprland = prev.hyprland.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./text-input-v3-clears-a-composition-explicitly.patch
      ./a-layer-can-stay-on-the-focused-window.patch
    ];
  });
}
