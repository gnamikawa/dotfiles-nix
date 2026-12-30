airpods=/org/bluez/hci0/dev_AA_AA_AA_AA_AA_AA
iphone=/org/bluez/hci0/dev_BB_BB_BB_BB_BB_BB
other_phone=/org/bluez/hci0/dev_CC_CC_CC_CC_CC_CC
speaker=/org/bluez/hci0/dev_DD_DD_DD_DD_DD_DD

setup() {
  export DEVICES="$BATS_TEST_TMPDIR/devices"
  export SIGNALS="$BATS_TEST_TMPDIR/signals"
  export CONNECT_CALLS="$BATS_TEST_TMPDIR/connect-calls"
  export CONNECT_ERROR="$BATS_TEST_TMPDIR/connect-error"
  export UNPLUG_ON_SLEEP="$BATS_TEST_TMPDIR/unplug-on-sleep"
  touch "$SIGNALS" "$CONNECT_CALLS"

  stubs="$BATS_TEST_TMPDIR/stubs"
  mkdir -p "$stubs" "$DEVICES"
  cat >"$stubs/gdbus" <<'EOF'
#!/bin/sh
cat "$SIGNALS"
EOF
  cat >"$stubs/busctl" <<'EOF'
#!/bin/sh
case "$1" in
  --list)
    echo /org/bluez/hci0
    for device in "$DEVICES"/*; do
      echo "/org/bluez/hci0/${device##*/}"
      echo "/org/bluez/hci0/${device##*/}/sep1"
      if [ -e "$device/State" ]; then
        echo "/org/bluez/hci0/${device##*/}/sep1/fd2"
      fi
    done
    ;;
  get-property)
    device=${3#/org/bluez/hci0/}
    cat "$DEVICES/${device%%/*}/$5"
    ;;
  call)
    echo "$3 $5 $7" >>"$CONNECT_CALLS"
    if [ -e "$CONNECT_ERROR" ]; then
      cat "$CONNECT_ERROR" >&2
      exit 1
    fi
    ;;
esac
EOF
  cat >"$stubs/sleep" <<'EOF'
#!/bin/sh
if [ -e "$UNPLUG_ON_SLEEP" ]; then
  echo "b false" >"$(cat "$UNPLUG_ON_SLEEP")"
fi
EOF
  chmod +x "$stubs"/*
  export PATH="$stubs:$PATH"

  service="$BATS_TEST_TMPDIR/iphone-audio"
  write_shell_application_options="set -o errexit -o nounset -o pipefail"
  {
    echo "$write_shell_application_options"
    cat "$IPHONE_AUDIO_SH"
  } >"$service"
}

add_device() {
  local directory="$DEVICES/${1##*/}"
  mkdir -p "$directory"
  echo "s \"$2\"" >"$directory/Icon"
  echo "s \"bluetooth:$3\"" >"$directory/Modalias"
  echo "b $4" >"$directory/Paired"
  echo "b $5" >"$directory/Connected"
}

add_audio_link() {
  echo "s \"$2\"" >"$DEVICES/${1##*/}/State"
}

signal_media_control_connected() {
  echo "$1: org.freedesktop.DBus.Properties.PropertiesChanged ('org.bluez.MediaControl1', {'Connected': <true>}, @as [])" >>"$SIGNALS"
}

signal_connected() {
  echo "$1: org.freedesktop.DBus.Properties.PropertiesChanged ('org.bluez.Device1', {'Connected': <true>}, @as [])" >>"$SIGNALS"
}

signal_bluetooth_up() {
  echo "The name org.bluez is owned by :1.5" >>"$SIGNALS"
}

connect_count() {
  wc -l <"$CONNECT_CALLS"
}

@test "connecting AirPods connects only the iPhone's audio profile, so the service never asks for phone calls" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  signal_connected "$airpods"
  bash "$service"
  [ "$(cat "$CONNECT_CALLS")" = "$iphone ConnectProfile 0000110a-0000-1000-8000-00805f9b34fb" ]
}

@test "AirPods that connected before the service started still bring the iPhone in" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  signal_bluetooth_up
  bash "$service"
  [ "$(connect_count)" -eq 1 ]
}

@test "a speaker from another maker does not bring the iPhone in" {
  add_device "$speaker" audio-headphones v0494p0001d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  signal_connected "$speaker"
  bash "$service"
  [ "$(connect_count)" -eq 0 ]
}

@test "an unpaired iPhone nearby and a phone from another maker are never connected" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 false false
  add_device "$other_phone" phone v0075p0001d0001 true false
  signal_connected "$airpods"
  run bash "$service"
  [ "$status" -eq 0 ]
  [ "$(connect_count)" -eq 0 ]
  [[ "$output" == *"no iPhone is paired"* ]]
}

@test "an iPhone that does not answer is tried five times, and the service lives on" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  echo "Call failed: br-connection-page-timeout" >"$CONNECT_ERROR"
  signal_connected "$airpods"
  bash "$service"
  [ "$(connect_count)" -eq 5 ]
}

@test "an iPhone whose audio is already connected is not tried again" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true true
  echo "Call failed: Already Connected" >"$CONNECT_ERROR"
  signal_connected "$airpods"
  bash "$service"
  [ "$(connect_count)" -eq 1 ]
}

@test "the retries stop once the AirPods disconnect, so iPhone audio does not land on the speakers" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  echo "Call failed: br-connection-page-timeout" >"$CONNECT_ERROR"
  echo "$DEVICES/${airpods##*/}/Connected" >"$UNPLUG_ON_SLEEP"
  signal_connected "$airpods"
  bash "$service"
  [ "$(connect_count)" -eq 1 ]
}

@test "an iPhone already connected but silent is connected afresh, because an iPhone only moves its sound to a new connection" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true true
  add_audio_link "$iphone" idle
  signal_connected "$airpods"
  bash "$service"
  [ "$(cat "$CONNECT_CALLS")" = "$iphone DisconnectProfile 0000110a-0000-1000-8000-00805f9b34fb
$iphone ConnectProfile 0000110a-0000-1000-8000-00805f9b34fb" ]
}

@test "an iPhone already playing through this computer is not interrupted" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true true
  add_audio_link "$iphone" active
  signal_connected "$airpods"
  run bash "$service"
  [ "$status" -eq 0 ]
  ! grep DisconnectProfile "$CONNECT_CALLS"
}

@test "AirPods announcing their media controls are not a second connection, so the iPhone's sound is not cut off as it starts" {
  add_device "$airpods" audio-headphones v004Cp2024d0001 true true
  add_device "$iphone" phone v004Cp7000d0001 true false
  signal_connected "$airpods"
  signal_media_control_connected "$airpods"
  bash "$service"
  [ "$(connect_count)" -eq 1 ]
}
