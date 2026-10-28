let
  palette = import ./palette.nix;

  roleVocabulary =
    p: overlayBackdropColor:
    let
      colorVariantGenerator = (
        colorIndex: builtins.mapAttrs (key: _: p.colors.${key}.${colorIndex}) p.colors
      );
    in
    {
      background = {
        default = p.background."100";
        secondary = p.background."200";
      };

      componentBackground = {
        default = colorVariantGenerator "100";
        hover = colorVariantGenerator "200";
        active = colorVariantGenerator "300";
      };

      border = {
        default = colorVariantGenerator "400";
        hover = colorVariantGenerator "500";
        active = colorVariantGenerator "600";
      };

      highContrastBackground = {
        default = colorVariantGenerator "700";
        hover = colorVariantGenerator "800";
      };

      text = {
        secondary = colorVariantGenerator "900";
        primary = colorVariantGenerator "1000";
      };

      overlay.backdrop = {
        color = overlayBackdropColor;
        opacity = 0.8;
      };
    };
in
{
  dark = roleVocabulary palette.dark "var(--ds-background-200)";
  light = roleVocabulary palette.light "var(--ds-gray-100)";
}
