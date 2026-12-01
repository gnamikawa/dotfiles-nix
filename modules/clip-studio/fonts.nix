# The fonts.conf Clip Studio Paint's Wine reads instead of the system's.
# Wine's DirectWrite opens every font fontconfig lists, one after another, each
# time it starts, so this lists only the fonts for English and Japanese.
# Add a font here to make it available in Clip Studio.
{ pkgs }:

let
  fonts = pkgs.linkFarm "clip-studio-fonts" [
    {
      name = "NotoSans.ttf";
      path = "${pkgs.noto-fonts}/share/fonts/noto/NotoSans.ttf";
    }
    {
      name = "NotoSans-Italic.ttf";
      path = "${pkgs.noto-fonts}/share/fonts/noto/NotoSans-Italic.ttf";
    }
    {
      name = "NotoSerif.ttf";
      path = "${pkgs.noto-fonts}/share/fonts/noto/NotoSerif.ttf";
    }
    {
      name = "NotoSerif-Italic.ttf";
      path = "${pkgs.noto-fonts}/share/fonts/noto/NotoSerif-Italic.ttf";
    }
    {
      name = "NotoSansCJK-VF.otf.ttc";
      path = "${pkgs.noto-fonts-cjk-sans}/share/fonts/opentype/noto-cjk/NotoSansCJK-VF.otf.ttc";
    }
  ];
in
pkgs.writeText "clip-studio-fonts.conf" ''
  <?xml version="1.0"?>
  <!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
  <fontconfig>
    <dir>${fonts}</dir>
    <cachedir prefix="xdg">fontconfig-clip-studio</cachedir>
  </fontconfig>
''
