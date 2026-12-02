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
  googleFontsRevision = "5174b3333331c966c38f4355d50b03ca1c1df2f9";

  googleFontFiles = {
    "hachimarupop/HachiMaruPop-Regular.ttf" = "sha256-eECJEMjxovF0onnLwUhLSLcXgAOeuj/hviv8xdTfP5g=";
    "yuseimagic/YuseiMagic-Regular.ttf" = "sha256-ggmGFfOe2dpqjMxnS5AG5Jxw3Vt3WnoWl/a+3SLOJaI=";
    "yomogi/Yomogi-Regular.ttf" = "sha256-NCTjS7lR6Jv13SVUpl2JZDNeo8BWD40eqao1ke9zy6k=";
    "zenkurenaido/ZenKurenaido-Regular.ttf" = "sha256-WLjZMNn8EMilgQwIW643jay5jQd5Bz7m1T2Rnxnuak8=";
    "yujisyuku/YujiSyuku-Regular.ttf" = "sha256-gnKOuvyMlzkeLatjNBSoBvNEuOTiIn0wcXnwe1SPymE=";
    "hinamincho/HinaMincho-Regular.ttf" = "sha256-g5X6+gwnIbS1wnQDHhM2/qD3A9kIsXXuIfi6LxrVZqA=";
    "kaiseitokumin/KaiseiTokumin-Regular.ttf" = "sha256-P72+xTk2mu0Rux+gzdodGeokbnlRBzVzg9+lYYSKQn0=";
    "kaiseitokumin/KaiseiTokumin-Medium.ttf" = "sha256-/FisCBRoyjoGyfi4kHf7vwHFdynB1Xh8x/M62z5A1vM=";
    "kaiseitokumin/KaiseiTokumin-Bold.ttf" = "sha256-RUD2tcMnJKzJxLp3aSGVB43kOk7nYtQ2450y+o0ac8k=";
    "kaiseitokumin/KaiseiTokumin-ExtraBold.ttf" = "sha256-v0S7PiPMcDv7GREYM/eOZRmY0KKxhj7/nojOyziovFM=";
    "zenoldmincho/ZenOldMincho-Regular.ttf" = "sha256-TAUaeKIcTo6dzPHHVHdtM/NWuMxu+V2bZHYbm66BS4Q=";
    "zenoldmincho/ZenOldMincho-Medium.ttf" = "sha256-5gx5YeURDQ8I+QLeQ/5ghl8VOIRf8gksd5g3JX76w78=";
    "zenoldmincho/ZenOldMincho-SemiBold.ttf" = "sha256-2YuXg2Uggff55mKwVovd6vZGKWLdOe32h4EmjrYOo6A=";
    "zenoldmincho/ZenOldMincho-Bold.ttf" = "sha256-1rlcH/RcjawVPSiWHkw319A7ZIMwxx+ITRJNxlKhPA0=";
    "zenoldmincho/ZenOldMincho-Black.ttf" = "sha256-hKgNi8p519lHiTUEWyFu0AOtQP3qX9kRbVJOsm6HLNw=";
  };

  installGoogleFontFile =
    path: hash:
    let
      file = pkgs.fetchurl {
        url = "https://raw.githubusercontent.com/google/fonts/${googleFontsRevision}/ofl/${path}";
        inherit hash;
      };
    in
    ''install -Dm644 ${file} "$out/share/fonts/truetype/google-fonts-selection/${baseNameOf path}"'';

  google-fonts-selection = pkgs.stdenvNoCC.mkDerivation {
    pname = "google-fonts-selection";
    version = "0-unstable-${googleFontsRevision}";
    dontUnpack = true;
    installPhase =
      googleFontFiles |> pkgs.lib.mapAttrsToList installGoogleFontFile |> pkgs.lib.concatLines;
    meta = {
      license = pkgs.lib.licenses.ofl;
      homepage = "https://fonts.google.com";
    };
  };
in
{
  home.packages = [
    ankoku-zonji
    fz-gitta
    fz-korota
    g-comic-horror
    google-fonts-selection
    rinmincho
    umeboshi-natural
    umeboshi-zatumemo
    zuden-pippi
  ];
}
