{ pkgs, firefox }:

import ./firefox-with-videos.nix {
  inherit pkgs firefox;
  name = "firefox-pops-out-every-playing-video";
  check = ./firefox-pops-out-every-playing-video/check.py;
}
