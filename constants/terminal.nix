let
  theme = import ./theme.nix;

  ansiSlots = t: {
    selection = {
      background = t.componentBackground.active.amber;
      text = t.text.secondary.amber;
    };

    normal = {
      text = t.text.primary.gray;
      background = t.background.default;

      error = t.text.secondary.red;
      warning = t.text.secondary.amber;
      success = t.text.secondary.green;

      info = t.text.secondary.blue;
      secondaryInfo = t.text.secondary.teal;

      special = t.text.secondary.purple;
    };

    bright = {
      text = t.text.primary.gray;
      background = t.background.default;

      error = t.text.primary.red;
      warning = t.text.primary.amber;
      success = t.text.primary.green;

      info = t.text.primary.blue;
      secondaryInfo = t.text.primary.teal;

      special = t.text.primary.purple;
    };
  };
in
builtins.mapAttrs (_: ansiSlots) theme
