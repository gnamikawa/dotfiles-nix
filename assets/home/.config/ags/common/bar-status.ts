import NM from "gi://NM";

export type WifiStatus = {
  hasDevice: boolean;
  enabled: boolean;
  state: number | null;
  connectivity: number;
  strength: number | null;
  connectionName: string | null;
};

export function wifiIconFor(wifi: WifiStatus): string {
  if (!wifi.hasDevice || !wifi.enabled) return "wifi-off";
  if (wifi.state !== NM.DeviceState.ACTIVATED) return "wifi-off";
  if (wifi.connectivity !== NM.ConnectivityState.FULL) return "wifi-zero";
  const strength = wifi.strength ?? 0;
  if (strength >= 75) return "wifi";
  if (strength >= 50) return "wifi-high";
  if (strength >= 25) return "wifi-low";
  return "wifi-zero";
}

export function wifiTooltipFor(wifi: WifiStatus): string {
  if (!wifi.hasDevice) return "No Wi-Fi adapter";
  if (!wifi.enabled) return "Wi-Fi off";
  const DS = NM.DeviceState;
  if (wifi.state === DS.UNAVAILABLE) return "Wi-Fi unavailable";
  if (wifi.state === DS.DISCONNECTED) return "Not connected";
  if (wifi.state === DS.FAILED) return "Connection failed";
  if (wifi.state !== DS.ACTIVATED) return "Connecting…";
  const name = wifi.connectionName ?? "Wi-Fi";
  if (wifi.connectivity !== NM.ConnectivityState.FULL) {
    return `${name} — no internet`;
  }
  return `${name} · ${wifi.strength ?? 0}%`;
}

export type LinkKind = "ethernet" | "tether" | "wifi";

export type NetworkLink = {
  kind: LinkKind;
  state: number;
  primary: boolean;
};

export type NetworkView = {
  icon: string;
  dashes: boolean[];
  tooltipMarkup: string;
};

const linkRank: LinkKind[] = ["ethernet", "tether", "wifi"];
const linkName: Record<LinkKind, string> = {
  ethernet: "Ethernet",
  tether: "iPhone",
  wifi: "Wi-Fi",
};

export function networkView(
  links: NetworkLink[],
  wifi: WifiStatus,
): NetworkView {
  const working = links
    .filter((link) => link.state === NM.DeviceState.ACTIVATED)
    .sort(
      (a, b) =>
        Number(b.primary) - Number(a.primary) ||
        linkRank.indexOf(a.kind) - linkRank.indexOf(b.kind),
    );
  const [inUse] = working;
  if (!inUse) {
    return {
      icon: wifiIconFor(wifi),
      dashes: [],
      tooltipMarkup: wifiTooltipFor(wifi),
    };
  }
  const icon =
    inUse.kind === "wifi"
      ? wifiIconFor(wifi)
      : inUse.kind === "tether"
        ? "smartphone"
        : "ethernet-port";
  const offline =
    wifi.connectivity === NM.ConnectivityState.FULL ? "" : " — no internet";
  const lines = working.map((link, index) =>
    index === 0
      ? `<b>${linkName[link.kind]}</b>${offline}`
      : linkName[link.kind],
  );
  return {
    icon,
    dashes: working.length > 1 ? working.map((_, index) => index === 0) : [],
    tooltipMarkup: lines.join("\n"),
  };
}

export function bluetoothIconFor(powered: boolean, connected: boolean): string {
  if (!powered) return "bluetooth-off";
  if (connected) return "bluetooth-connected";
  return "bluetooth";
}

export function bluetoothTooltipFor(
  powered: boolean,
  connected: boolean,
): string {
  if (!powered) return "Bluetooth off";
  if (connected) return "Bluetooth connected";
  return "Bluetooth on";
}

export function batteryIconFor(fraction: number, charging: boolean): string {
  const pct = Math.round(fraction * 100);
  if (charging) return "battery-charging";
  if (pct <= 15) return "battery-warning";
  if (pct <= 40) return "battery-low";
  if (pct <= 80) return "battery-medium";
  return "battery-full";
}

export function batteryTooltipFor(fraction: number, charging: boolean): string {
  const pct = Math.round(fraction * 100);
  if (charging) return pct >= 100 ? "Fully charged" : `Charging · ${pct}%`;
  return `${pct}% remaining`;
}
