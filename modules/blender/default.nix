{
  pkgs,
  lib,
  bleedingEdge,
  config,
  ...
}:
let
  blender = bleedingEdge.blender.overrideAttrs (old: {
    patches = (old.patches or [ ]) ++ [
      ./input-method-events-carry-their-own-data.patch
      ./text-edit-mode-accepts-input-method-text.patch
    ];
  });

  tategaki-text = pkgs.stdenvNoCC.mkDerivation {
    pname = "blender-addon-tategaki-text";
    version = "3.0.0";
    src = pkgs.fetchFromGitHub {
      owner = "nepia11";
      repo = "tategaki-text";
      tag = "v3";
      hash = "sha256-jj9vpjfSptfDCwAcYRqz+WK9LeIXE/4Nlx24qm9NzhA=";
    };
    patches = [
      ./tategaki-text-logs-outside-its-read-only-folder.patch
      ./tategaki-text-joins-with-a-temporary-context-override.patch
    ];
    installPhase = ''
      runHook preInstall
      install -Dm644 -t $out __init__.py LICENSE
      install -Dm644 -t $out/lib lib/*.py
      runHook postInstall
    '';
    meta = {
      license = lib.licenses.mit;
      homepage = "https://github.com/nepia11/tategaki-text";
    };
  };

  userAddonsDirectory = ".config/blender/${lib.versions.majorMinor blender.version}/scripts/addons";
in
{
  home.packages = [ (config.lib.nixGL.wrap blender) ];

  home.file."${userAddonsDirectory}/tategaki_text".source = tategaki-text;
}
