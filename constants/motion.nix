let
  swift = "cubic-bezier(0.175, 0.885, 0.32, 1.1)";
in
{
  timing = {
    inherit swift;
  };

  overlay = {
    timing = swift;
    duration = 300;
    scale = 0.96;
  };

  popover = {
    timing = swift;
    duration = 200;
  };
}
