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
