{ pkgs }:
name: facts:

let
  inherit (pkgs) lib;

  brokenFacts =
    facts
    |> lib.mapAttrsToList (
      group: groupFacts:
      groupFacts
      |> lib.filterAttrs (_: holds: !holds)
      |> lib.attrNames
      |> map (fact: "${group}: ${fact}")
    )
    |> lib.flatten;

  report = lib.concatMapStrings (fact: "echo ${lib.escapeShellArg fact}\n") brokenFacts;

  checkScript =
    if brokenFacts == [ ] then
      ''touch "$out"''
    else
      ''
        echo "These facts no longer hold:"
        ${report}
        exit 1
      '';
in
pkgs.runCommand name { } checkScript
