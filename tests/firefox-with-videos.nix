{
  pkgs,
  firefox,
  name,
  check,
}:

let
  buildInputs = {
    nativeBuildInputs = [
      pkgs.ffmpeg-headless
      pkgs.pulseaudio
      pkgs.python3
    ];
  };
  runCheck = ''
    export HOME="$TMPDIR/home"
    export FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}
    export MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1
    export XDG_RUNTIME_DIR="$TMPDIR/run"
    mkdir "$HOME" media
    mkdir -m 700 "$XDG_RUNTIME_DIR"
    pulseaudio -n --daemonize --exit-idle-time=-1 \
      -L module-native-protocol-unix -L module-null-sink
    ffmpeg -loglevel error -f lavfi -i testsrc=size=640x360:duration=60 \
      -f lavfi -i sine=duration=60 -c:v libvpx -c:a libopus media/clip.webm
    for name in First Second; do
      cat > "media/$name-video.html" <<EOF
    <title>$name video</title>
    <video autoplay loop src="clip.webm"></video>
    <script>onhashchange = () => (document.title = "Third video")</script>
    EOF
    done
    for name in Paused Bystander Chosen Unloaded Front; do
      echo "<title>$name video</title><video src=clip.webm></video>" \
        > "media/$name-video.html"
    done
    PYTHONPATH=${./firefox-with-videos} python3 ${check} \
      ${firefox}/bin/firefox "$PWD/media"
    touch "$out"
  '';
in
pkgs.runCommand name buildInputs runCheck
