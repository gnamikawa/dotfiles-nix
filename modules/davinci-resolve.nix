{ config, pkgs, ... }:
let
  curlThatRetriesIntoAFile = pkgs.writeShellScriptBin "curl" ''
    response=$(mktemp)
    ${pkgs.lib.getExe pkgs.curl} --fail --retry 5 --retry-all-errors --output "$response" "$@" || exit
    cat "$response"
    rm "$response"
  '';
  davinciResolve = pkgs.davinci-resolve.override { curl = curlThatRetriesIntoAFile; };
in
{
  home.packages = [
    (config.lib.nixGL.wrap davinciResolve)
  ];
}
