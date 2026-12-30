{ pkgs, firefox }:

import ./firefox-with-videos.nix {
  inherit pkgs firefox;
  name = "firefox-pip-windows-carry-their-tab-title";
  check = ./firefox-pip-windows-carry-their-tab-title/check.py;
}
