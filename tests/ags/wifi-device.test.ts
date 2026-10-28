import { expect, test } from "vitest";

import {
  followWifiDevice,
  type WifiDeviceSource,
} from "../../assets/home/.config/ags/common/wifi-device";

type FakeDevice = { name: string; wifi: boolean };

test("follows the Wi-Fi device across a NetworkManager restart, because a restart replaces every device object and a stale one reads as Connecting… while online", () => {
  const ethernet: FakeDevice = { name: "eno1", wifi: false };
  const before: FakeDevice = { name: "wlp5s0 (before restart)", wifi: true };
  const after: FakeDevice = { name: "wlp5s0 (after restart)", wifi: true };

  let devices: FakeDevice[] = [ethernet, before];
  let devicesChanged!: () => void;
  let unsubscribed = false;
  const source: WifiDeviceSource<FakeDevice, FakeDevice> = {
    getDevices: () => devices,
    isWifi: (device): device is FakeDevice => device.wifi,
    subscribeDevices: (callback) => {
      devicesChanged = callback;
      return () => {
        unsubscribed = true;
      };
    },
  };

  const seen: (string | null)[] = [];
  const stop = followWifiDevice(source, (device) => {
    seen.push(device?.name ?? null);
  });

  devices = [];
  devicesChanged();
  devices = [ethernet, after];
  devicesChanged();

  expect(seen).toEqual([
    "wlp5s0 (before restart)",
    null,
    "wlp5s0 (after restart)",
  ]);

  stop();
  expect(unsubscribed).toBe(true);
});
