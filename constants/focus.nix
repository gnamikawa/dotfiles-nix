let
  ring = "0 0 0 2px var(--ds-background-100), 0 0 0 4px var(--ds-focus-color)";
  ringOutline = "2px solid var(--ds-focus-color)";
in
{
  light = {
    inherit ring ringOutline;
    color = "var(--ds-blue-700)";
    border = "0 0 0 1px var(--ds-gray-alpha-600), 0px 0px 0px 4px #00000029";
  };

  dark = {
    inherit ring ringOutline;
    color = "var(--ds-blue-900)";
    border = "0 0 0 1px var(--ds-gray-alpha-600), 0px 0px 0px 4px #ffffff3d";
  };
}
