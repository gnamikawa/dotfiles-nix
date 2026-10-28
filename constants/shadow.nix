let
  family =
    {
      borderBase,
      borderInset,
      xxs,
      xs,
      small,
      medium,
      modalElevated,
    }:
    let
      backgroundBorder = "0 0 0 1px var(--ds-background-200)";

      ringed = layers: "${borderBase}, ${layers}, ${backgroundBorder}";
    in
    {
      inherit
        backgroundBorder
        borderBase
        borderInset
        small
        medium
        modalElevated
        ;

      "2xs" = xxs;
      inherit xs;

      border = "${borderBase}, ${backgroundBorder}";
      borderSmall = ringed small;
      borderMedium = ringed medium;

      large = "0px 2px 2px #0000000a, 0px 8px 16px -4px #0000000a";
      borderLarge = ringed "0px 2px 2px #0000000a, 0px 8px 16px -4px #0000000a";

      xl = "0px 1px 1px #00000005, 0px 4px 8px -4px #0000000a, 0px 16px 24px -8px #0000000f";
      "2xl" = "0px 1px 1px #00000005, 0px 8px 16px -4px #0000000a, 0px 24px 32px -8px #0000000f";

      tooltip = ringed "0px 1px 1px #00000005, 0px 4px 8px #0000000a";
      menu = ringed "0px 1px 1px #00000005, 0px 4px 8px -4px #0000000a, 0px 16px 24px -8px #0000000f";

      modal = ringed "0px 1px 1px #00000005, 0px 8px 16px -4px #0000000a, 0px 24px 32px -8px #0000000f";
      fullscreen = ringed "0px 1px 1px #00000005, 0px 8px 16px -4px #0000000a, 0px 24px 32px -8px #0000000f";
    };
in
{
  light = family {
    borderBase = "0 0 0 1px #00000014";
    borderInset = "inset 0 0 0 1px #00000014";
    xxs = "0px 1px 1px #0000000a";
    xs = "0px 1px 2px #0000000a";
    small = "0px 2px 2px #0000000a";
    medium = "0px 2px 2px #0000000a, 0px 8px 8px -8px #0000000a";
    modalElevated = "0px 0px 0px 1px #00000014, 0px 32px 72px -12px #0000000f, 0px 8px 32px -12px #00000014, 0px 8px 24px -12px #0000001f";
  };

  dark = family {
    borderBase = "0 0 0 1px #ffffff25";
    borderInset = "inset 0 0 0 1px #ffffff1a";
    xxs = "0px 1px 1px #00000029";
    xs = "0px 1px 2px #00000029";
    small = "0px 1px 2px #00000029";
    medium = "0px 2px 2px #00000052, 0px 8px 8px -8px #00000029";
    modalElevated = "0 0 0 1px var(--ds-gray-alpha-400), 0px 32px 72px -12px #0000000f, 0px 8px 32px -12px #00000014, 0px 8px 24px -12px #0000001f";
  };
}
