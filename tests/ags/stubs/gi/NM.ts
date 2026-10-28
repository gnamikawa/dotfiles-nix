export const fakeNetworkManager = { wireless_enabled: true };

export default {
  Client: { new: () => fakeNetworkManager },
};
