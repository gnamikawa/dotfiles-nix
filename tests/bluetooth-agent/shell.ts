import GLib from "gi://GLib?version=2.0";
import System from "system";
import {
  acceptPairing,
  pairingCardOpen,
  pairingRequest,
} from "./common/pairing";
import { startBluetoothAgent } from "./services/bluetooth-agent";

const POLL_MS = 100;

startBluetoothAgent();

GLib.timeout_add(GLib.PRIORITY_DEFAULT, POLL_MS, () => {
  System.gc();
  if (pairingCardOpen.peek()) {
    const request = pairingRequest.peek();
    console.log(`card: ${request?.device} ${request?.code}`);
    acceptPairing();
  }
  return GLib.SOURCE_CONTINUE;
});

new GLib.MainLoop(null, false).run();
