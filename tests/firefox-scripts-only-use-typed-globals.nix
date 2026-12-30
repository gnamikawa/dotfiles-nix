{ pkgs, config }:

let
  installedTypes = "${config.home.homeDirectory}/.local/share/firefox-types";
  types = config.home.file.".local/share/firefox-types".source;
  typescriptInNeovim = pkgs.typescript_5;
  newestTypescript = pkgs.typescript;
  runCheck = ''
    cp ${../modules/firefox}/*.js ${../modules/firefox}/jsconfig.json .
    substituteInPlace jsconfig.json --replace-fail ${installedTypes} ${types}
    for script in *.js; do
      [ "$(head -n 1 "$script")" = "// @ts-check" ] || {
        echo "$script must start with // @ts-check"
        exit 1
      }
    done
    ${typescriptInNeovim}/bin/tsc --pretty false -p jsconfig.json
    ${newestTypescript}/bin/tsc --pretty false -p jsconfig.json
    touch "$out"
  '';
in
pkgs.runCommand "firefox-scripts-only-use-typed-globals" { } runCheck
