{ pkgs, constants }:

let
  inherit (pkgs) lib;
  inherit (constants)
    palette
    motion
    radius
    shadow
    space
    type
    ;

  alphaOf = hex: lib.fromHexString (lib.substring 7 2 hex);
  darkGrayAlpha = palette.dark.colors.gray-alpha;
  bodyFamilies = [
    "copy"
    "label"
    "button"
  ];
  typeClassCount =
    ([ "heading" ] ++ bodyFamilies)
    |> map (family: lib.length (lib.attrNames type.${family}))
    |> lib.foldl' builtins.add 0;

  facts = {
    palette = {
      "Dark gray-alpha 800 is less opaque than 700, because ramps are transcribed as Geist publishes them, dips included" =
        alphaOf darkGrayAlpha."800" < alphaOf darkGrayAlpha."700";
      "Light gray-alpha 200 and 400 are the same byte, as Geist publishes them" =
        palette.light.colors.gray-alpha."200" == palette.light.colors.gray-alpha."400";
      "Dark purple 200 is Geist's current-generation value, not purple 300's colour" =
        palette.dark.colors.purple."200" == "#2E1938";
      "Selection is the top of the gray ramp and its text the bottom, as Geist aliases them" =
        lib.all
          (
            theme:
            theme.selection == theme.colors.gray."1000" && theme.selection-text-color == theme.colors.gray."100"
          )
          [
            palette.dark
            palette.light
          ];
    };

    motion = {
      "Durations are integer milliseconds, because CSS and GTK widget properties both read one number without parsing" =
        builtins.isInt motion.overlay.duration && builtins.isInt motion.popover.duration;
    };

    radius = {
      "There is no marketing radius, because the marketing family is not transcribed" =
        !(radius ? marketing);
    };

    shadow = {
      "Modal and fullscreen shadows are byte-identical, as in Geist, and both are kept because both are published names" =
        lib.all (theme: theme.modal == theme.fullscreen) [
          shadow.dark
          shadow.light
        ];
    };

    space = {
      "The spacing scale has no negative 3x, 6x or 10x, because Geist publishes none and missing members are not invented" =
        lib.all (step: !(space.negative ? ${step})) [
          "3x"
          "6x"
          "10x"
        ];
      "There is no negative section gap, because Geist publishes none" = !(space.gapNegative ? section);
    };

    type = {
      "Only headings carry letter-spacing, because the other families have no letter-spacing declaration in Geist" =
        bodyFamilies
        |> lib.all (family: type.${family} |> lib.attrValues |> lib.all (class: !(class ? letterSpacing)));
      "Label 13 mono leads at 20px where label 13 leads at 16px, as Geist publishes them" =
        type.label."13-mono".lineHeight == "20px" && type.label."13".lineHeight == "16px";
      "Font families name one font with no fallback chain, so a broken install looks obviously wrong" =
        !(lib.hasInfix "," type.family.sans) && !(lib.hasInfix "," type.family.mono);
      "All thirty type classes are transcribed, not only the ones in use" = typeClassCount == 30;
    };
  };
in
import ./check-facts.nix { inherit pkgs; } "constants-facts" facts
