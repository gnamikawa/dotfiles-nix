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

export type WiredLink = {
  kind: "ethernet" | "tether";
  state: number;
};

export function shownWiredLink<L extends WiredLink>(links: L[]): L | null {
  const plugged = links.filter(
    (link) => link.state >= NM.DeviceState.DISCONNECTED,
  );
  return (
    plugged.find((link) => link.state === NM.DeviceState.ACTIVATED) ??
    plugged[0] ??
    null
  );
}

export function wiredIconFor(link: WiredLink): string {
  return link.kind === "tether" ? "smartphone" : "ethernet-port";
}

export function wiredTooltipFor(link: WiredLink, connectivity: number): string {
  const name = link.kind === "tether" ? "iPhone tether" : "Ethernet";
  const DS = NM.DeviceState;
  if (link.state === DS.DISCONNECTED) return `${name} — not connected`;
  if (link.state === DS.FAILED) return `${name} — connection failed`;
  if (link.state !== DS.ACTIVATED) return `${name} — connecting…`;
  if (connectivity !== NM.ConnectivityState.FULL) {
    return `${name} — no internet`;
  }
  return name;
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
