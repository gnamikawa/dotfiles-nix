# Running on a distribution other than NixOS. Home Manager then sets up the
# session environment NixOS would otherwise provide. Every standalone setup
# includes this by hand; under NixOS it is never included.

{ ... }:
{
  targets.genericLinux.enable = true;
}
