let
  scale = {
    base = "4px";
    "2x" = "8px";
    "3x" = "12px";
    "4x" = "16px";
    "6x" = "24px";
    "8x" = "32px";
    "10x" = "40px";
    "16x" = "64px";
    "24x" = "96px";
    "32x" = "128px";
    "48x" = "192px";
    "64x" = "256px";

    small = "32px";
    medium = "36px";
    large = "40px";
  };

  negative = {
    base = "-4px";
    "2x" = "-8px";
    "4x" = "-16px";
    "8x" = "-32px";
    "16x" = "-64px";
    "24x" = "-96px";
    "32x" = "-128px";
    "48x" = "-192px";
    "64x" = "-256px";

    small = "-32px";
    medium = "-36px";
    large = "-40px";
  };
in
scale
// {
  inherit negative;

  gap = {
    base = "24px";
    half = "12px";
    quarter = scale."2x";
    double = scale.large;
    section = scale.small;
  };

  gapNegative = {
    base = "-24px";
    half = "-12px";
    quarter = negative."2x";
    double = negative.large;
  };

  controlHeight = {
    small = scale.small;
    medium = scale.medium;
    large = scale.large;
  };

  form = {
    small = {
      font = "14px";
      lineHeight = "14px";
      height = scale.small;
    };
    medium = {
      font = "14px";
      lineHeight = "20px";
      height = scale.medium;
    };
    large = {
      font = "16px";
      lineHeight = "24px";
      height = scale.large;
    };
  };

  popover = {
    padding = "6px";
    rowPadding = "0 8px";
  };
}
