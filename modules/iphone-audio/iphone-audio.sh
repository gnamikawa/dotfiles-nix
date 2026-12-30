audio_source_profile="0000110a-0000-1000-8000-00805f9b34fb"
connect_attempts=5
seconds_between_attempts=5

bluetooth_came_up='^The name org\.bluez is owned by '
device_connected="^(/org/bluez/hci[0-9]+/dev_[0-9A-F_]{17}): org\.freedesktop\.DBus\.Properties\.PropertiesChanged \('org\.bluez\.Device1', .*'Connected': <true>"

known_devices() {
  busctl --list tree org.bluez | grep -E '^/org/bluez/hci[0-9]+/dev_[0-9A-F_]{17}$' || true
}

property_starts_with() {
  local device=$1 property=$2 expected=$3 value
  value=$(busctl get-property org.bluez "$device" org.bluez.Device1 "$property" 2>/dev/null) || return 1
  [[ $value == "$expected"* ]]
}

is_apple_device() {
  property_starts_with "$1" Modalias 's "bluetooth:v004C'
}

are_connected_airpods() {
  property_starts_with "$1" Connected "b true" &&
    property_starts_with "$1" Icon 's "audio-head' &&
    is_apple_device "$1"
}

is_paired_iphone() {
  property_starts_with "$1" Paired "b true" &&
    property_starts_with "$1" Icon 's "phone"' &&
    is_apple_device "$1"
}

audio_links_of() {
  busctl --list tree org.bluez | grep -E "^$1/(sep[0-9]+/)?fd[0-9]+$" || true
}

drop_silent_audio_link() {
  local iphone=$1 link state
  for link in $(audio_links_of "$iphone"); do
    state=$(busctl get-property org.bluez "$link" org.bluez.MediaTransport1 State 2>/dev/null) || continue
    if [[ $state == 's "idle"' ]]; then
      echo "The iPhone is connected but silent, so its audio is connected afresh"
      busctl call org.bluez "$iphone" org.bluez.Device1 DisconnectProfile s "$audio_source_profile" || true
      return
    fi
  done
}

connect_iphone_audio() {
  local airpods=$1 iphone=$2 attempt reply
  for ((attempt = 1; attempt <= connect_attempts; attempt++)); do
    if ! are_connected_airpods "$airpods"; then
      echo "The AirPods disconnected, so the iPhone is left alone"
      return
    fi
    if reply=$(busctl call org.bluez "$iphone" org.bluez.Device1 ConnectProfile s "$audio_source_profile" 2>&1); then
      echo "iPhone audio connected"
      return
    fi
    if [[ ${reply,,} == *already*connected* ]]; then
      echo "iPhone audio was already connected"
      return
    fi
    echo "Attempt $attempt of $connect_attempts to connect iPhone audio failed: $reply"
    if ((attempt < connect_attempts)); then
      sleep "$seconds_between_attempts"
    fi
  done
}

follow_airpods() {
  local airpods=$1 device iphone_found=false
  are_connected_airpods "$airpods" || return 0
  for device in $(known_devices); do
    if is_paired_iphone "$device"; then
      iphone_found=true
      drop_silent_audio_link "$device"
      connect_iphone_audio "$airpods" "$device"
    fi
  done
  if [[ $iphone_found == false ]]; then
    echo "AirPods are connected, but no iPhone is paired with this computer"
  fi
}

while read -r signal; do
  if [[ $signal =~ $bluetooth_came_up ]]; then
    for device in $(known_devices); do
      follow_airpods "$device"
    done
  elif [[ $signal =~ $device_connected ]]; then
    follow_airpods "${BASH_REMATCH[1]}"
  fi
done < <(gdbus monitor --system --dest org.bluez)
