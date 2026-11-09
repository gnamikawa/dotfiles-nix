import { createBinding, createComputed, createExternal } from "ags";
import { createPoll } from "ags/time";
import { Gtk } from "ags/gtk4";
import NM from "gi://NM";
import AstalBluetooth from "gi://AstalBluetooth";
import AstalBattery from "gi://AstalBattery";
import { bindLucideIcon } from "../../common/icons";
import {
  batteryIconFor,
  batteryTooltipFor,
  bluetoothIconFor,
  bluetoothTooltipFor,
  shownWiredLink,
  wifiIconFor,
  wifiTooltipFor,
  wiredIconFor,
  wiredTooltipFor,
  type WifiStatus,
  type WiredLink,
} from "../../common/bar-status";
import {
  findWifiDevice,
  followWifiDevice,
  type WifiDeviceSource,
} from "../../common/wifi-device";

const bluetooth = AstalBluetooth.get_default();

const nmClientNotAstalNetwork = NM.Client.new(null);

const wifiDeviceSource: WifiDeviceSource<NM.Device, NM.DeviceWifi> = {
  getDevices: () => nmClientNotAstalNetwork.get_devices(),
  isWifi: (device): device is NM.DeviceWifi =>
    device.get_device_type() === NM.DeviceType.WIFI,
  subscribeDevices: (callback) => {
    const id = nmClientNotAstalNetwork.connect("notify::devices", callback);
    return () => nmClientNotAstalNetwork.disconnect(id);
  },
};

const wifiDevice = createExternal(findWifiDevice(wifiDeviceSource), (set) =>
  followWifiDevice(wifiDeviceSource, set),
);

const wirelessEnabled = createBinding(
  nmClientNotAstalNetwork,
  "wirelessEnabled",
);
const connectivity = createBinding(nmClientNotAstalNetwork, "connectivity");
const wifiState = createComputed(() => {
  const device = wifiDevice();
  return device ? createBinding(device, "state")() : null;
});
const wifiStrength = createComputed(() => {
  const device = wifiDevice();
  return device
    ? createBinding(device, "activeAccessPoint", "strength")()
    : null;
});
const wifiConnectionName = createComputed(() => {
  const device = wifiDevice();
  return device ? createBinding(device, "activeConnection", "id")() : null;
});

const wifiStatus = createComputed((): WifiStatus => ({
  hasDevice: Boolean(wifiDevice()),
  enabled: wirelessEnabled(),
  state: wifiState(),
  connectivity: connectivity(),
  strength: wifiStrength(),
  connectionName: wifiConnectionName(),
}));
const wifiIconName = createComputed(() => wifiIconFor(wifiStatus()));
const wifiTooltip = createComputed(() => wifiTooltipFor(wifiStatus()));

const listWiredDevices = () =>
  nmClientNotAstalNetwork
    .get_devices()
    .filter((device) => device.get_device_type() === NM.DeviceType.ETHERNET);

const wiredDevices = createExternal(listWiredDevices(), (set) => {
  const id = nmClientNotAstalNetwork.connect("notify::devices", () =>
    set(listWiredDevices()),
  );
  return () => nmClientNotAstalNetwork.disconnect(id);
});

const wiredLinks = createComputed(() =>
  wiredDevices().map((device): WiredLink => ({
    kind: device.get_driver() === "ipheth" ? "tether" : "ethernet",
    state: createBinding(device, "state")(),
  })),
);
const wiredLink = createComputed(() => shownWiredLink(wiredLinks()));
const hasWiredLink = createComputed(() => wiredLink() !== null);
const wiredIconName = createComputed(() => {
  const link = wiredLink();
  return link ? wiredIconFor(link) : "ethernet-port";
});
const wiredTooltip = createComputed(() => {
  const link = wiredLink();
  return link ? wiredTooltipFor(link, connectivity()) : "";
});

const isPowered = createBinding(bluetooth, "isPowered");
const isConnected = createBinding(bluetooth, "isConnected");
const btIconName = createComputed(() =>
  bluetoothIconFor(isPowered(), isConnected()),
);
const btTooltip = createComputed(() =>
  bluetoothTooltipFor(isPowered(), isConnected()),
);

const battery = AstalBattery.get_default();
const hasBattery = battery?.get_is_present() ?? false;

const batteryPercentage = hasBattery
  ? createBinding(battery!, "percentage")
  : null;
const batteryCharging = hasBattery ? createBinding(battery!, "charging") : null;
const batteryIconName = createComputed(() =>
  batteryIconFor(batteryPercentage!(), batteryCharging!()),
);
const batteryTooltip = createComputed(() =>
  batteryTooltipFor(batteryPercentage!(), batteryCharging!()),
);

export default function Bar() {
  const fmtTime = () =>
    new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  const fmtDate = () =>
    new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  const time = createPoll(fmtTime(), 1000, fmtTime);
  const clockTooltip = createPoll(fmtDate(), 60_000, fmtDate);

  return (
    <box class="bar-content" spacing={0}>
      <box class="bar-left" hexpand />
      <box class="bar-right" spacing={10} valign={Gtk.Align.CENTER}>
        <image
          class="bar-icon"
          tooltipText={btTooltip}
          pixelSize={16}
          $={(self) => bindLucideIcon(self, btIconName)}
        />
        <image
          class="bar-icon"
          visible={hasWiredLink}
          tooltipText={wiredTooltip}
          pixelSize={16}
          $={(self) => bindLucideIcon(self, wiredIconName)}
        />
        <image
          class="bar-icon"
          tooltipText={wifiTooltip}
          pixelSize={16}
          $={(self) => bindLucideIcon(self, wifiIconName)}
        />
        {hasBattery && (
          <image
            class="bar-icon"
            tooltipText={batteryTooltip}
            pixelSize={16}
            $={(self) => bindLucideIcon(self, batteryIconName)}
          />
        )}
        <label
          class="bar-clock text-button-14"
          label={time}
          tooltipText={clockTooltip}
        />
      </box>
    </box>
  );
}
