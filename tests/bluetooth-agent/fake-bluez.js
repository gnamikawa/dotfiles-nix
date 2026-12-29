import Gio from "gi://Gio?version=2.0";
import GLib from "gi://GLib?version=2.0";
import System from "system";

const DEVICE_PATH = "/org/bluez/hci0/dev_AA_AA_AA_AA_AA_AA";
const DEVICE = "org.bluez.Device1";
const PASSKEY = 4321;
const TIME_FOR_GARBAGE_COLLECTION_MS = 1500;
const ANSWER_TIMEOUT_MS = 5000;

const bus = Gio.DBus.system;
const loop = new GLib.MainLoop(null, false);
let exitCode = 1;

function finish(code, message) {
  print(message);
  exitCode = code;
  loop.quit();
}

const device = Gio.DBusExportedObject.wrapJSObject(
  `<node><interface name="${DEVICE}">
    <property name="Alias" type="s" access="read"/>
    <property name="Trusted" type="b" access="readwrite"/>
  </interface></node>`,
  {
    Alias: "Test phone",
    get Trusted() {
      return false;
    },
    set Trusted(value) {
      if (value) finish(0, "the phone is paired and trusted");
    },
  },
);
device.export(bus, DEVICE_PATH);

function announcePaired() {
  const change = [DEVICE, { Paired: new GLib.Variant("b", true) }, []];
  bus.emit_signal(
    null,
    DEVICE_PATH,
    "org.freedesktop.DBus.Properties",
    "PropertiesChanged",
    new GLib.Variant("(sa{sv}as)", change),
  );
}

function askToConfirm(shell, agentPath) {
  bus.call(
    shell,
    agentPath,
    "org.bluez.Agent1",
    "RequestConfirmation",
    new GLib.Variant("(ou)", [DEVICE_PATH, PASSKEY]),
    null,
    Gio.DBusCallFlags.NONE,
    ANSWER_TIMEOUT_MS,
    null,
    (_bus, result) => {
      try {
        bus.call_finish(result);
        announcePaired();
      } catch (error) {
        finish(1, `the shell did not answer: ${error.message}`);
      }
    },
  );
}

const manager = Gio.DBusExportedObject.wrapJSObject(
  `<node><interface name="org.bluez.AgentManager1">
    <method name="RegisterAgent">
      <arg type="o" direction="in"/>
      <arg type="s" direction="in"/>
    </method>
    <method name="RequestDefaultAgent"><arg type="o" direction="in"/></method>
  </interface></node>`,
  {
    RegisterAgent() {},
    RequestDefaultAgentAsync([agentPath], invocation) {
      const shell = invocation.get_sender();
      invocation.return_value(null);
      GLib.timeout_add(
        GLib.PRIORITY_DEFAULT,
        TIME_FOR_GARBAGE_COLLECTION_MS,
        () => {
          askToConfirm(shell, agentPath);
          return GLib.SOURCE_REMOVE;
        },
      );
    },
  },
);
manager.export(bus, "/org/bluez");

Gio.bus_own_name_on_connection(
  bus,
  "org.bluez",
  Gio.BusNameOwnerFlags.NONE,
  null,
  null,
);

loop.run();
System.exit(exitCode);
