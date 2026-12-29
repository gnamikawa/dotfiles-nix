{ pkgs, firefox }:

pkgs.runCommand "firefox-pip-windows-carry-their-tab-title"
  {
    nativeBuildInputs = [
      pkgs.ffmpeg-headless
      pkgs.python3
    ];
  }
  ''
    export HOME="$TMPDIR/home"
    export FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}
    export MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1
    mkdir "$HOME" media
    ffmpeg -loglevel error -f lavfi -i testsrc=size=640x360:duration=60 \
      -f lavfi -i sine=duration=60 -c:v libvpx -c:a libopus media/clip.webm
    for name in First Second; do
      cat > "media/$name-video.html" <<EOF
    <title>$name video</title>
    <video autoplay loop src="clip.webm"></video>
    <script>onhashchange = () => (document.title = "Third video")</script>
    EOF
    done
    python3 ${./firefox-pip-windows-carry-their-tab-title/check.py} \
      ${firefox}/bin/firefox "$PWD/media"
    touch "$out"
  ''
