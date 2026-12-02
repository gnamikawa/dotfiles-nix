{ pkgs, ... }:
let
  fontDirectories = {
    otf = "opentype";
    ttf = "truetype";
  };

  installFonts =
    {
      pname,
      version,
      src,
      license,
      homepage,
      format ? "otf",
    }:
    pkgs.stdenvNoCC.mkDerivation {
      inherit pname version src;
      nativeBuildInputs = [ pkgs.unzip ];
      sourceRoot = ".";
      installPhase = ''
        runHook preInstall
        find . -name '*.${format}' -exec install -Dm644 -t "$out/share/fonts/${fontDirectories.${format}}/${pname}" {} +
        runHook postInstall
      '';
      meta = { inherit license homepage; };
    };

  fz-korota = installFonts {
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

  fz-gitta = installFonts {
    pname = "fz-gitta";
    version = "2024-05-24";
    src = pkgs.fetchurl {
      name = "fz-gitta.zip";
      url = "https://zone108.main.jp/download.php?id=JP010_gitta";
      hash = "sha256-70P13HMTfshNOvDu2TL+8iJXT6cp4xX9xE8pQb+Vuck=";
    };
    license = pkgs.lib.licenses.ofl;
    homepage = "https://zone108.main.jp/index.php?view=gitta&lang=ja";
  };

  rinmincho = installFonts {
    pname = "rinmincho";
    version = "1.0.0";
    src = pkgs.fetchurl {
      url = "https://rinmincho.pages.dev/RinMincho_v1.0.0.zip";
      hash = "sha256-ApMGwlkfsNZSlt8ofajLvKtypHKlm6doPbO56NMzaHI=";
    };
    format = "ttf";
    license = pkgs.lib.licenses.ofl;
    homepage = "https://rinmincho.pages.dev/";
  };

  zuden-pippi = installFonts {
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
    fz-gitta
    fz-korota
    rinmincho
    zuden-pippi
  ];
}
