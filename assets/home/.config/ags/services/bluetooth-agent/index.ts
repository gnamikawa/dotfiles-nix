import Gio from "gi://Gio?version=2.0";
import GLib from "gi://GLib?version=2.0";
import { createBluetoothAgent, type DeviceChange } from "./agent";

const BLUEZ = "org.bluez";
const DEVICE = "org.bluez.Device1";
const PROPERTIES = "org.freedesktop.DBus.Properties";
const AGENT_PATH = "/io/Astal/ags/BluetoothAgent";
const SCREEN_AND_YES_NO_KEYS = "DisplayYesNo";
const NAME_LOOKUP_TIMEOUT_MS = 500;

const keptFromGarbageCollection: unknown[] = [];

const AGENT_INTERFACE = `
<node>
  <interface name="org.bluez.Agent1">
    <method name="Release"/>
    <method name="Cancel"/>
    <method name="RequestPinCode">
      <arg type="o" direction="in"/>
      <arg type="s" direction="out"/>
    </method>
    <method name="DisplayPinCode">
      <arg type="o" direction="in"/>
      <arg type="s" direction="in"/>
    </method>
    <method name="DisplayPasskey">
      <arg type="o" direction="in"/>
      <arg type="u" direction="in"/>
      <arg type="q" direction="in"/>
    </method>
    <method name="RequestConfirmation">
      <arg type="o" direction="in"/>
      <arg type="u" direction="in"/>
    </method>
    <method name="RequestAuthorization">
      <arg type="o" direction="in"/>
    </method>
    <method name="AuthorizeService">
      <arg type="o" direction="in"/>
      <arg type="s" direction="in"/>
    </method>
  </interface>
</node>`;

function addressIn(devicePath: string): string {
  return devicePath.replace(/^.*\/dev_/, "").replaceAll("_", ":");
}

export function startBluetoothAgent(): void {
  const bus = Gio.DBus.system;

  function callBluez(
    path: string,
    iface: string,
    method: string,
    parameters: GLib.Variant,
    then: () => void = () => {},
  ) {
    bus.call(
      BLUEZ,
      path,
      iface,
      method,
      parameters,
      null,
      Gio.DBusCallFlags.NONE,
      -1,
      null,
      (_source, result) => {
        try {
          bus.call_finish(result);
          then();
        } catch (err) {
          console.error(`bluetooth agent: ${method}: ${err}`);
        }
      },
    );
  }

  function nameOf(devicePath: string): string {
    try {
      const reply = bus.call_sync(
        BLUEZ,
        devicePath,
        PROPERTIES,
        "Get",
        new GLib.Variant("(ss)", [DEVICE, "Alias"]),
        null,
        Gio.DBusCallFlags.NONE,
        NAME_LOOKUP_TIMEOUT_MS,
        null,
      );
      const [alias] = reply.recursiveUnpack() as [string];
      return alias;
    } catch {
      return addressIn(devicePath);
    }
  }

  function trust(devicePath: string) {
    const trusted = new GLib.Variant("(ssv)", [
      DEVICE,
      "Trusted",
      new GLib.Variant("b", true),
    ]);
    callBluez(devicePath, PROPERTIES, "Set", trusted);
  }

  const agent = createBluetoothAgent({
    nameOf,
    trust,
    pinReply: (pin) => new GLib.Variant("(s)", [pin]),
  });

  const exported = Gio.DBusExportedObject.wrapJSObject(
    AGENT_INTERFACE,
    agent.methods,
  );
  exported.export(bus, AGENT_PATH);
  keptFromGarbageCollection.push(exported);

  function register() {
    const manager = "org.bluez.AgentManager1";
    callBluez(
      "/org/bluez",
      manager,
      "RegisterAgent",
      new GLib.Variant("(os)", [AGENT_PATH, SCREEN_AND_YES_NO_KEYS]),
      () =>
        callBluez(
          "/org/bluez",
          manager,
          "RequestDefaultAgent",
          new GLib.Variant("(o)", [AGENT_PATH]),
          () => console.log("bluetooth agent: ready to answer pairing"),
        ),
    );
  }

  bus.signal_subscribe(
    BLUEZ,
    PROPERTIES,
    "PropertiesChanged",
    null,
    DEVICE,
    Gio.DBusSignalFlags.NONE,
    (_bus, _sender, devicePath, _iface, _signal, parameters) => {
      const [, change] = parameters.recursiveUnpack() as [string, DeviceChange];
      agent.deviceChanged(devicePath, change);
    },
  );

  Gio.bus_watch_name(
    Gio.BusType.SYSTEM,
    BLUEZ,
    Gio.BusNameWatcherFlags.NONE,
    register,
    agent.withdraw,
  );
}
