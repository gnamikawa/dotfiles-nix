import {
  declinePairing,
  openPairingCard,
  pairingRequest,
  type PairingKind,
} from "../../common/pairing";

export interface Invocation {
  return_value: (value: unknown) => void;
  return_dbus_error: (name: string, message: string) => void;
}

export interface Bluez {
  nameOf: (devicePath: string) => string;
  trust: (devicePath: string) => void;
  pinReply: (pin: string) => unknown;
}

export interface DeviceChange {
  Paired?: boolean;
  Bonded?: boolean;
  Connected?: boolean;
}

function log(devicePath: string, event: string) {
  console.log(`bluetooth agent: ${devicePath}: ${event}`);
}

const sixDigits = (passkey: number) => String(passkey).padStart(6, "0");

export function createBluetoothAgent(bluez: Bluez) {
  const trustOncePaired = new Set<string>();
  const allowedUntilDisconnected = new Set<string>();
  let deviceOnCard: string | null = null;

  function show(devicePath: string, kind: PairingKind, code?: string) {
    log(devicePath, kind);
    openPairingCard({ kind, device: bluez.nameOf(devicePath), code }, null);
    deviceOnCard = devicePath;
  }

  function ask(
    devicePath: string,
    kind: PairingKind,
    invocation: Invocation,
    replyFor: (pin: string) => unknown,
    code?: string,
  ) {
    log(devicePath, `asked ${kind}`);
    openPairingCard(
      { kind, device: bluez.nameOf(devicePath), code },
      {
        accept: (pin, always) => {
          log(devicePath, `accepted ${kind}${always ? " always" : ""}`);
          if (kind !== "allow-connection") trustOncePaired.add(devicePath);
          else if (always) bluez.trust(devicePath);
          else allowedUntilDisconnected.add(devicePath);
          invocation.return_value(replyFor(pin));
        },
        decline: () => {
          log(devicePath, `declined or withdrawn ${kind}`);
          invocation.return_dbus_error("org.bluez.Error.Rejected", "Declined");
        },
      },
    );
    deviceOnCard = devicePath;
  }

  function withdraw() {
    deviceOnCard = null;
    declinePairing();
  }

  const nothing = () => null;

  const methods = {
    ReleaseAsync(_params: [], invocation: Invocation) {
      withdraw();
      invocation.return_value(null);
    },
    CancelAsync(_params: [], invocation: Invocation) {
      withdraw();
      invocation.return_value(null);
    },
    RequestConfirmationAsync(
      [devicePath, passkey]: [string, number],
      invocation: Invocation,
    ) {
      const code = sixDigits(passkey);
      ask(devicePath, "confirm-code", invocation, nothing, code);
    },
    RequestAuthorizationAsync([devicePath]: [string], invocation: Invocation) {
      ask(devicePath, "allow-pairing", invocation, nothing);
    },
    AuthorizeServiceAsync(
      [devicePath]: [string, string],
      invocation: Invocation,
    ) {
      if (allowedUntilDisconnected.has(devicePath)) {
        invocation.return_value(null);
        return;
      }
      ask(devicePath, "allow-connection", invocation, nothing);
    },
    RequestPinCodeAsync([devicePath]: [string], invocation: Invocation) {
      ask(devicePath, "enter-pin", invocation, bluez.pinReply);
    },
    DisplayPinCodeAsync(
      [devicePath, pin]: [string, string],
      invocation: Invocation,
    ) {
      show(devicePath, "show-code", pin);
      invocation.return_value(null);
    },
    DisplayPasskeyAsync(
      [devicePath, passkey, typedSoFar]: [string, number, number],
      invocation: Invocation,
    ) {
      if (typedSoFar === 0) show(devicePath, "show-code", sixDigits(passkey));
      invocation.return_value(null);
    },
  };

  function deviceChanged(devicePath: string, change: DeviceChange) {
    const pairingSucceeded = change.Bonded || change.Paired;
    if (pairingSucceeded && trustOncePaired.delete(devicePath)) {
      bluez.trust(devicePath);
    }
    if (change.Connected === false) {
      trustOncePaired.delete(devicePath);
      allowedUntilDisconnected.delete(devicePath);
    }
    const cardIsAboutPairing =
      pairingRequest.peek()?.kind !== "allow-connection";
    const questionIsMoot =
      change.Connected === false || (pairingSucceeded && cardIsAboutPairing);
    if (questionIsMoot && devicePath === deviceOnCard) withdraw();
  }

  return { methods, deviceChanged, withdraw };
}
