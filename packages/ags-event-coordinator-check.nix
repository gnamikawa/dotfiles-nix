# ags-tests — runs every vitest file under tests/ags against the AGS shell
# source. Both trees are copied whole rather than file by file: a hand-picked
# list once left three of the seven test files silently unrun.

{ pkgs }:

let
  inherit (pkgs) lib;
  testSource = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../assets/home/.config/ags
      ../tests/ags
    ];
  };
  npmSource = lib.fileset.toSource {
    root = ../tests/ags;
    fileset = lib.fileset.unions [
      ../tests/ags/package.json
      ../tests/ags/package-lock.json
    ];
  };
  npmDependencies = pkgs.fetchNpmDeps {
    name = "ags-tests-npm-deps";
    src = npmSource;
    hash = "sha256-1fFldoCPSQj+0CTTwLHCe6NSg80YpnvDOWFJSXdXmdk=";
  };
in
pkgs.buildNpmPackage {
  pname = "ags-tests";
  version = "1";
  src = testSource;
  npmRoot = "tests/ags";
  npmDeps = npmDependencies;
  dontNpmBuild = true;

  installPhase = ''
    runHook preInstall

    npm --prefix tests/ags test
    touch "$out"

    runHook postInstall
  '';
}
