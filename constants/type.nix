let
  sans = "Geist";
  mono = "Geist Mono";

  normal = 400;
  medium = 500;
  semibold = 600;

  headingClass = size: lineHeight: letterSpacing: {
    family = sans;
    inherit size lineHeight letterSpacing;
    weight = semibold;
  };

  textClass = family: weight: size: lineHeight: {
    inherit
      family
      size
      lineHeight
      weight
      ;
  };
in
{
  family = { inherit sans mono; };
  weight = { inherit normal medium semibold; };

  heading = {
    "14" = headingClass "14px" "20px" "-0.28px";
    "16" = headingClass "16px" "24px" "-0.32px";
    "20" = headingClass "20px" "26px" "-0.4px";
    "24" = headingClass "24px" "32px" "-0.96px";
    "32" = headingClass "32px" "40px" "-1.28px";
    "40" = headingClass "40px" "48px" "-2.4px";
    "48" = headingClass "48px" "56px" "-2.88px";
    "56" = headingClass "56px" "56px" "-3.36px";
    "64" = headingClass "64px" "64px" "-3.84px";
    "72" = headingClass "72px" "72px" "-4.32px";
  };

  copy = {
    "13" = textClass sans normal "13px" "18px";
    "13-mono" = textClass mono normal "13px" "18px";
    "14" = textClass sans normal "14px" "20px";
    "14-mono" = textClass mono normal "14px" "20px";
    "16" = textClass sans normal "16px" "24px";
    "18" = textClass sans normal "18px" "28px";
    "20" = textClass sans normal "20px" "36px";
    "24" = textClass sans normal "24px" "36px";
  };

  label = {
    "12" = textClass sans normal "12px" "16px";
    "12-mono" = textClass mono normal "12px" "16px";
    "13" = textClass sans normal "13px" "16px";
    "13-mono" = textClass mono normal "13px" "20px";
    "14" = textClass sans normal "14px" "20px";
    "14-mono" = textClass mono normal "14px" "20px";
    "16" = textClass sans normal "16px" "20px";
    "18" = textClass sans normal "18px" "20px";
    "20" = textClass sans normal "20px" "32px";
  };

  button = {
    "12" = textClass sans medium "12px" "16px";
    "14" = textClass sans medium "14px" "20px";
    "16" = textClass sans medium "16px" "20px";
  };
}
