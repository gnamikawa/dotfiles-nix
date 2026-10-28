# nixGL — wraps GUI packages so they can use another distribution's GL drivers
# (ADR-0003). Only the standalone graphical setups include it, by hand; under
# NixOS it is left out and `config.lib.nixGL.wrap` stays the identity function.
# The terminal profile ships no GUI package, so its setup leaves this out too.

{ nixgl, ... }:
{
  targets.genericLinux.nixGL.packages = nixgl.packages;
  targets.genericLinux.nixGL.defaultWrapper = "mesa";
}
