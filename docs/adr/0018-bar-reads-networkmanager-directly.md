# The bar reads NetworkManager directly, not through AstalNetwork

The bar's Wi-Fi glyph uses `gi://NM`, the NetworkManager introspection library,
instead of the `AstalNetwork` wrapper the rest of the Astal stack offers. Merely
constructing the `AstalNetwork.Network` singleton runs its Wifi constructor,
which carries three upstream bugs:

1. `on_active_connection` wires a notify callback but never syncs `internet`
   from the current state. When the connection reaches ACTIVATED before the
   callback is attached (typical after a reconnect or resume), `internet`
   latches at DISCONNECTED and the icon stays `network-wireless-offline`
   forever.
2. The `access_point_added` handler inserts into a string-keyed table without
   checking `ap.bssid` for null. NetworkManager emits access-point events with a
   null bssid for transient management frames during association, and
   `g_str_hash(NULL)` segfaults the whole shell. This produced six core dumps in
   a row when `nmcli connection up` reactivated Wi-Fi.
3. `on_active_access_point` dereferences the access-point wrapper without a null
   check after a lookup miss, spraying assertion failures at boot.

`gi://NM` is the same library `AstalNetwork` wraps, so the bar gets the same
properties (state, connectivity, strength) without the caching layer that holds
these bugs. The Wi-Fi device is followed across NetworkManager restarts
(`common/wifi-device.ts`), because a device object dies with the process that
exposed it.

## Considered options

- **AstalNetwork.** Rejected for the bugs above; constructing it is enough to
  trigger them, so even unused imports of it are unsafe.
- **Polling nmcli.** Rejected: it trades live property signals for a timer and a
  subprocess per tick.

## Consequences

Anything else in the shell that needs network state should also use `gi://NM`.
Revisit when upstream astal-network fixes the three bugs.
