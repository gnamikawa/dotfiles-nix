export type WifiDeviceSource<D, W extends D> = {
  getDevices(): D[];
  isWifi(device: D): device is W;
  subscribeDevices(callback: () => void): () => void;
};

export function findWifiDevice<D, W extends D>(
  source: WifiDeviceSource<D, W>,
): W | null {
  return source.getDevices().find(source.isWifi) ?? null;
}

export function followWifiDevice<D, W extends D>(
  source: WifiDeviceSource<D, W>,
  onDevice: (device: W | null) => void,
): () => void {
  const report = () => onDevice(findWifiDevice(source));
  report();
  return source.subscribeDevices(report);
}
