{ pkgs, firefox }:

import ./firefox-with-videos.nix {
  inherit pkgs firefox;
  name = "firefox-pips-move-only-through-the-desktop";
  check = ./firefox-pips-move-only-through-the-desktop/check.py;
}
