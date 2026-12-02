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
        find . -iname '*.${format}' -exec install -Dm644 -t "$out/share/fonts/${fontDirectories.${format}}/${pname}" {} +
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

  ankoku-zonji = installFonts {
    pname = "ankoku-zonji";
    version = "1.0-2026-10-18";
    src = pkgs.fetchurl {
      url = "https://www.ankokukoubou.com/font/ankokuzonji.zip";
      hash = "sha256-YZjE+/ICCFdEh15MqMaEvmZ2U0bIPHPjAd7JjFKcZFU=";
    };
    format = "ttf";
    license = pkgs.lib.licenses.unfree // {
      url = "https://www.ankokukoubou.com/font/ankokuzonji.htm";
    };
    homepage = "https://www.ankokukoubou.com/font/ankokuzonji.htm";
  };

  g-comic-horror = installFonts {
    pname = "g-comic-horror";
    version = "0.11";
    src = pkgs.fetchurl {
      name = "g-comic-horror.zip";
      url = "https://drive.google.com/uc?export=download&id=1Qp4Ri56DLhWwgHqZtHxgzNfqWn4TEyXb";
      hash = "sha256-8ghsYPO0y6754xHcld7emNxkv6POxvpDKWH8hWhPJOo=";
    };
    format = "ttf";
    license = pkgs.lib.licenses.unfree // {
      url = "https://material.animehack.jp/font_gcomichorror.html";
    };
    homepage = "https://material.animehack.jp/font_gcomichorror.html";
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

  umeboshiLicense = pkgs.lib.licenses.unfree // {
    url = "https://font.xxenxx.net/terms-of-service/";
  };

  umeboshi-zatumemo = installFonts {
    pname = "umeboshi-zatumemo";
    version = "2026-05-26";
    src = pkgs.fetchurl {
      url = "https://font.xxenxx.net/wp-content/uploads/2026/05/umeboshi_zatumemo.zip";
      hash = "sha256-z1iUBwf77Tep3sM1E4yrRVu8eU/7Er4CX1e8f+bPaEY=";
    };
    format = "ttf";
    license = umeboshiLicense;
    homepage = "https://font.xxenxx.net/umeboshizatumemo/";
  };

  umeboshi-natural = installFonts {
    pname = "umeboshi-natural";
    version = "2026-05-26";
    src = pkgs.fetchurl {
      url = "https://font.xxenxx.net/wp-content/uploads/2026/05/umeboshi_natural.zip";
      hash = "sha256-uzXUnjFFJ7OYbb2P8i/cts6v+J6JuMM4JDTbKN6SlgY=";
    };
    format = "ttf";
    license = umeboshiLicense;
    homepage = "https://font.xxenxx.net/umeboshinatural/";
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
    ankoku-zonji
    fz-gitta
    fz-korota
    g-comic-horror
    rinmincho
    umeboshi-natural
    umeboshi-zatumemo
    zuden-pippi
  ];
}
