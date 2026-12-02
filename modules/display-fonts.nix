{ pkgs, ... }:
let
  installOpenTypeFonts =
    {
      pname,
      version,
      src,
      license,
      homepage,
    }:
    pkgs.stdenvNoCC.mkDerivation {
      inherit pname version src;
      nativeBuildInputs = [ pkgs.unzip ];
      sourceRoot = ".";
      installPhase = ''
        runHook preInstall
        find . -name '*.otf' -exec install -Dm644 -t "$out/share/fonts/opentype/${pname}" {} +
        runHook postInstall
      '';
      meta = { inherit license homepage; };
    };

  fz-korota = installOpenTypeFonts {
    pname = "fz-korota";
    version = "2026-09-05";
    src = pkgs.fetchurl {
      name = "fz-korota.zip";
      url = "https://zone108.main.jp/download.php?id=JP009_korota";
      hash = "sha256-TC/Y9YCaGI/zkn7OEhtHjhDIEJwPnao2ottye+eM+qo=";
    };
    license = pkgs.lib.licenses.ofl;
    homepage = "https://zone108.main.jp/index.php?view=korota&lang=ja";
  };

  zuden-pippi = installOpenTypeFonts {
    pname = "zuden-pippi";
    version = "2026-11-13";
    src = pkgs.fetchurl {
      url = "https://moji-waku.com/download/zudenpippi.zip";
      hash = "sha256-8zsFuZVuksBACrbiTBi0aZ8zU1eM8kqZ/l6a1EomRtI=";
    };
    license = pkgs.lib.licenses.unfree // {
      url = "https://moji-waku.com/mj_work_license/";
    };
    homepage = "https://moji-waku.com/zudenpippi/";
  };
in
{
  home.packages = [
    fz-korota
    zuden-pippi
  ];
}
