{ pkgs, ... }:
let
  defaultDevelopmentEnvironment = pkgs.buildEnv {
    name = "default-development-environment";
    paths = (import ../devshells/default.nix pkgs).packages;
  };
in
{
  programs.bash.initExtra = ''
    if [ -z "''${DEFAULT_DEV_ENV-}" ]; then
      export DEFAULT_DEV_ENV=${defaultDevelopmentEnvironment}
      PATH=$DEFAULT_DEV_ENV/bin:$PATH
    fi
  '';

  programs.direnv.stdlib = ''
    drop_default_env() {
      PATH_rm "$DEFAULT_DEV_ENV/bin"
    }
  '';
}
