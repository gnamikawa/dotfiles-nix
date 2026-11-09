export const fakeNetworkManager = { wireless_enabled: true };

export default {
  Client: { new: () => fakeNetworkManager },
  DeviceState: {
    UNKNOWN: 0,
    UNMANAGED: 10,
    UNAVAILABLE: 20,
    DISCONNECTED: 30,
    PREPARE: 40,
    ACTIVATED: 100,
    FAILED: 120,
  },
  ConnectivityState: { UNKNOWN: 0, NONE: 1, PORTAL: 2, LIMITED: 3, FULL: 4 },
  DeviceType: { ETHERNET: 1, WIFI: 2 },
};
