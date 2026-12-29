import { describe, expect, test, vi } from "vitest";

const PHONE = "/org/bluez/hci0/dev_AA_AA_AA_AA_AA_AA";
const OTHER = "/org/bluez/hci0/dev_BB_BB_BB_BB_BB_BB";

async function load() {
  vi.resetModules();
  const card = await import("../../assets/home/.config/ags/common/pairing.ts");
  const { createBluetoothAgent } =
    await import("../../assets/home/.config/ags/services/bluetooth-agent/agent.ts");
  const trusted: string[] = [];
  const agent = createBluetoothAgent({
    nameOf: (path) => (path === PHONE ? "Phone" : "Other"),
    trust: (path) => trusted.push(path),
    pinReply: (pin) => ({ pin }),
  });
  return { card, agent, trusted };
}

function fakeInvocation() {
  return { return_value: vi.fn(), return_dbus_error: vi.fn() };
}

describe("the pairing card", () => {
  test("shows the device's name and all six digits, so the code can be compared with the one on the device", async () => {
    const { card, agent } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 4321], fakeInvocation());
    expect(card.pairingCardOpen()).toBe(true);
    expect(card.pairingRequest()).toEqual({
      kind: "confirm-code",
      device: "Phone",
      code: "004321",
    });
  });

  test("replies to Bluetooth only once you answer, and exactly once", async () => {
    const { card, agent } = await load();
    const invocation = fakeInvocation();
    agent.methods.RequestConfirmationAsync([PHONE, 1], invocation);
    expect(invocation.return_value).not.toHaveBeenCalled();
    card.acceptPairing();
    card.acceptPairing();
    card.declinePairing();
    expect(invocation.return_value).toHaveBeenCalledExactlyOnceWith(null);
    expect(invocation.return_dbus_error).not.toHaveBeenCalled();
    expect(card.pairingCardOpen()).toBe(false);
  });

  test("declining rejects the device and never trusts it", async () => {
    const { card, agent, trusted } = await load();
    const invocation = fakeInvocation();
    agent.methods.RequestConfirmationAsync([PHONE, 1], invocation);
    card.declinePairing();
    expect(invocation.return_dbus_error).toHaveBeenCalledExactlyOnceWith(
      "org.bluez.Error.Rejected",
      "Declined",
    );
    agent.deviceChanged(PHONE, { Paired: true });
    expect(trusted).toEqual([]);
  });

  test("keeps its content while it slides out, so the card does not go blank on the way", async () => {
    const { card, agent } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    card.declinePairing();
    expect(card.pairingRequest()?.device).toBe("Phone");
  });

  test("goes away when the device gives up, because an answer would no longer reach it", async () => {
    const { card, agent } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    agent.methods.CancelAsync([], fakeInvocation());
    expect(card.pairingCardOpen()).toBe(false);

    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    agent.deviceChanged(OTHER, { Connected: false });
    expect(card.pairingCardOpen()).toBe(true);
    agent.deviceChanged(PHONE, { Connected: false });
    expect(card.pairingCardOpen()).toBe(false);
  });

  test("a second request declines the first, so no device is left waiting behind the card", async () => {
    const { card, agent } = await load();
    const first = fakeInvocation();
    agent.methods.RequestConfirmationAsync([PHONE, 1], first);
    agent.methods.RequestAuthorizationAsync([OTHER], fakeInvocation());
    expect(first.return_dbus_error).toHaveBeenCalledOnce();
    expect(card.pairingRequest()?.device).toBe("Other");
    expect(card.pairingCardOpen()).toBe(true);
  });
});

describe("trust", () => {
  test("comes with pairing, but only once pairing succeeded, so one answer is enough for later connections", async () => {
    const { card, agent, trusted } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    card.acceptPairing();
    expect(trusted).toEqual([]);
    agent.deviceChanged(PHONE, { Paired: true });
    expect(trusted).toEqual([PHONE]);
  });

  test("comes as soon as the device is bonded, because BlueZ announces Paired only when it already asks to allow the connection", async () => {
    const { card, agent, trusted } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    card.acceptPairing();
    agent.deviceChanged(PHONE, { Bonded: true });
    expect(trusted).toEqual([PHONE]);
    agent.deviceChanged(PHONE, { Paired: true });
    expect(trusted).toEqual([PHONE]);
  });

  test("is still asked for when Paired is announced late, so the announcement never declines a connection for you", async () => {
    const { card, agent } = await load();
    const invocation = fakeInvocation();
    agent.methods.AuthorizeServiceAsync([PHONE, "music"], invocation);
    agent.deviceChanged(PHONE, { Paired: true });
    expect(card.pairingCardOpen()).toBe(true);
    expect(invocation.return_dbus_error).not.toHaveBeenCalled();
  });

  test("is not kept for a device whose pairing failed after you accepted", async () => {
    const { card, agent, trusted } = await load();
    agent.methods.RequestConfirmationAsync([PHONE, 1], fakeInvocation());
    card.acceptPairing();
    agent.deviceChanged(PHONE, { Connected: false });
    agent.deviceChanged(PHONE, { Paired: true });
    expect(trusted).toEqual([]);
  });

  test("is not given by allowing once, which covers every service the device asks for until it disconnects", async () => {
    const { card, agent, trusted } = await load();
    const [music, controls, nextTime] = [1, 2, 3].map(fakeInvocation);
    agent.methods.AuthorizeServiceAsync([PHONE, "music"], music);
    card.acceptPairing();
    agent.methods.AuthorizeServiceAsync([PHONE, "controls"], controls);
    expect(music.return_value).toHaveBeenCalledOnce();
    expect(controls.return_value).toHaveBeenCalledOnce();
    expect(card.pairingCardOpen()).toBe(false);

    agent.deviceChanged(PHONE, { Connected: false });
    agent.methods.AuthorizeServiceAsync([PHONE, "music"], nextTime);
    expect(card.pairingCardOpen()).toBe(true);
    expect(nextTime.return_value).not.toHaveBeenCalled();
    expect(trusted).toEqual([]);
  });

  test("is given at once by always allowing a paired device that asks to connect", async () => {
    const { card, agent, trusted } = await load();
    const invocation = fakeInvocation();
    agent.methods.AuthorizeServiceAsync([PHONE, "uuid"], invocation);
    card.acceptPairingAlways();
    expect(trusted).toEqual([PHONE]);
    expect(invocation.return_value).toHaveBeenCalledOnce();
  });
});

describe("codes that are typed", () => {
  test("an empty PIN is not sent, so an early key press does not fail the pairing", async () => {
    const { card, agent } = await load();
    const invocation = fakeInvocation();
    agent.methods.RequestPinCodeAsync([PHONE], invocation);
    card.acceptPairing();
    expect(invocation.return_value).not.toHaveBeenCalled();
    card.typePairingPin("0000");
    card.acceptPairing();
    expect(invocation.return_value).toHaveBeenCalledWith({ pin: "0000" });
  });

  test("a keyboard's code stays up until it is paired, and hiding it stays hidden while you type", async () => {
    const { card, agent } = await load();
    agent.methods.DisplayPasskeyAsync([PHONE, 123456, 0], fakeInvocation());
    card.acceptPairing();
    expect(card.pairingCardOpen()).toBe(true);
    card.declinePairing();
    agent.methods.DisplayPasskeyAsync([PHONE, 123456, 1], fakeInvocation());
    expect(card.pairingCardOpen()).toBe(false);

    agent.methods.DisplayPasskeyAsync([PHONE, 123456, 0], fakeInvocation());
    agent.deviceChanged(PHONE, { Paired: true });
    expect(card.pairingCardOpen()).toBe(false);
  });
});
