import {
  type Accessor,
  createBinding,
  createComputed,
  createExternal,
} from "ags";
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
  networkView,
  type LinkKind,
  type NetworkLink,
  type WifiStatus,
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
const linkKindOf = (device: NM.Device): LinkKind | null => {
  const type = device.get_device_type();
  if (type === NM.DeviceType.WIFI) return "wifi";
  if (type !== NM.DeviceType.ETHERNET) return null;
  return device.get_driver() === "ipheth" ? "tether" : "ethernet";
};

const linkDevices = createExternal(
  nmClientNotAstalNetwork.get_devices(),
  (set) => {
    const id = nmClientNotAstalNetwork.connect("notify::devices", () =>
      set(nmClientNotAstalNetwork.get_devices()),
    );
    return () => nmClientNotAstalNetwork.disconnect(id);
  },
);
const primaryConnectionPath = createComputed(
  () =>
    createBinding(nmClientNotAstalNetwork, "primaryConnection")()?.get_path() ??
    null,
);
const networkLinks = createComputed(() =>
  linkDevices().flatMap((device): NetworkLink[] => {
    const kind = linkKindOf(device);
    if (!kind) return [];
    const activePath =
      createBinding(device, "activeConnection")()?.get_path() ?? null;
    return [
      {
        kind,
        state: createBinding(device, "state")(),
        primary: activePath !== null && activePath === primaryConnectionPath(),
      },
    ];
  }),
);
const network = createComputed(() => networkView(networkLinks(), wifiStatus()));
const networkIconName = createComputed(() => network().icon);
const networkTooltip = createComputed(() => network().tooltipMarkup);
const networkDashes = createComputed(() => network().dashes);

function bindDashes(row: Gtk.Box, dashes: Accessor<boolean[]>): () => void {
  const draw = () => {
    for (let child = row.get_first_child(); child;) {
      const next = child.get_next_sibling();
      row.remove(child);
      child = next;
    }
    dashes.get().forEach((inUse) => {
      const dash = new Gtk.Box({ cssClasses: ["bar-link-dash"] });
      if (inUse) dash.add_css_class("bar-link-dash-in-use");
      row.append(dash);
    });
    row.set_visible(dashes.get().length > 0);
  };
  draw();
  return dashes.subscribe(draw);
}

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
        <box
          class="bar-network"
          orientation={Gtk.Orientation.VERTICAL}
          spacing={2}
          valign={Gtk.Align.CENTER}
          tooltipMarkup={networkTooltip}
        >
          <image
            class="bar-icon"
            pixelSize={16}
            $={(self) => bindLucideIcon(self, networkIconName)}
          />
          <box
            class="bar-link-dashes"
            spacing={2}
            halign={Gtk.Align.CENTER}
            $={(self) => bindDashes(self, networkDashes)}
          />
        </box>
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
