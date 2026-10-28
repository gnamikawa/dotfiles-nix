import { describe, expect, test, vi } from "vitest";

type FakeEntry = {
  text: string;
  grab_focus: ReturnType<typeof vi.fn>;
  connect: ReturnType<typeof vi.fn>;
};

function fakeEntry(): FakeEntry {
  return { text: "", grab_focus: vi.fn(), connect: vi.fn() };
}

type Harness = {
  controller: {
    phase: () => string;
    password: () => string;
    fault: () => string;
    shake: () => number;
    register: (entry: never) => void;
    update: (entry: never) => void;
    submit: () => void;
    focus: () => void;
  };
  attempts: () => string[];
  reject: () => Promise<void>;
  accept: () => Promise<void>;
  glib: typeof import("./stubs/gi/GLib.ts");
  onSuccess: ReturnType<typeof vi.fn>;
};

async function greeterHarness(): Promise<Harness> {
  vi.resetModules();
  const attempts: string[] = [];
  const settle: Array<(accepted: boolean) => void> = [];
  vi.doMock("../../assets/home/.config/ags/greeter/session.ts", () => ({
    login: (secret: string) => {
      attempts.push(secret);
      return new Promise<void>((resolve, reject) =>
        settle.push((accepted) =>
          accepted ? resolve() : reject("authentication failed"),
        ),
      );
    },
  }));
  const glib = await import("./stubs/gi/GLib.ts");
  const { createGreeterController } =
    await import("../../assets/home/.config/ags/greeter/controller.ts");
  const onSuccess = vi.fn();
  const controller = createGreeterController(onSuccess);
  const finish = async (accepted: boolean) => {
    settle.shift()?.(accepted);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return {
    controller,
    attempts: () => attempts,
    reject: () => finish(false),
    accept: () => finish(true),
    glib,
    onSuccess,
  };
}

async function lockHarness(): Promise<
  Harness & { lock: Awaited<ReturnType<typeof lockController>> }
> {
  vi.resetModules();
  const glib = await import("./stubs/gi/GLib.ts");
  const auth = await import("./stubs/gi/AstalAuth.ts");
  auth.fakePam.attempts = [];
  auth.fakePam.pending = [];
  const onSuccess = vi.fn();
  const lock = await lockController(onSuccess);
  lock.acquire();
  lock.acquired();
  const finish = async (accepted: boolean) => {
    auth.fakePam.pending.shift()?.(accepted);
    await Promise.resolve();
  };
  return {
    controller: lock,
    lock,
    attempts: () => auth.fakePam.attempts,
    reject: () => finish(false),
    accept: () => finish(true),
    glib,
    onSuccess,
  };
}

async function lockController(onSuccess: () => void) {
  const { createLockController } =
    await import("../../assets/home/.config/ags/lock/controller.ts");
  return createLockController(onSuccess);
}

function typeInto(harness: Harness, entry: FakeEntry, text: string) {
  entry.text = text;
  harness.controller.update(entry as never);
}

describe.each([
  ["the greeter", greeterHarness],
  ["the session lock", lockHarness],
])("%s's password entry", (_name, makeHarness) => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  test("ignores an empty submit", async () => {
    const harness = await makeHarness();
    harness.controller.submit();
    expect(harness.attempts()).toEqual([]);
  });

  test("sends one attempt however often Enter is pressed while it is in flight, so two windows or two presses cannot race the backend", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "hunter2");

    harness.controller.submit();
    harness.controller.submit();

    expect(harness.attempts()).toEqual(["hunter2"]);
  });

  test("clears the typed password from every entry when an attempt starts", async () => {
    const harness = await makeHarness();
    const first = fakeEntry();
    const second = fakeEntry();
    harness.controller.register(first as never);
    harness.controller.register(second as never);
    typeInto(harness, first, "hunter2");
    expect(second.text).toBe("hunter2");

    harness.controller.submit();

    expect([first.text, second.text, harness.controller.password()]).toEqual([
      "",
      "",
      "",
    ]);
  });

  test("rolls back a keystroke made while an attempt is in flight", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "hunter2");
    harness.controller.submit();

    typeInto(harness, entry, "x");

    expect(entry.text).toBe("");
  });

  test("shows a failure for two seconds, and a second failure gets its own full two seconds", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);

    typeInto(harness, entry, "wrong");
    harness.controller.submit();
    await harness.reject();
    expect(harness.controller.fault()).not.toBe("");

    harness.glib.advanceFakeClock(1500);
    typeInto(harness, entry, "again");
    harness.controller.submit();
    await harness.reject();
    harness.glib.advanceFakeClock(1500);
    expect(harness.controller.fault()).not.toBe("");
    harness.glib.advanceFakeClock(500);
    expect(harness.controller.fault()).toBe("");
  });

  test("flips shake on every failure, so the CSS shake replays on a second failure in a row", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    const shakes = [harness.controller.shake()];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      typeInto(harness, entry, "wrong");
      harness.controller.submit();
      await harness.reject();
      shakes.push(harness.controller.shake());
    }
    expect(shakes).toEqual([0, 1, 0]);
  });

  test("clears the failure message as soon as you type again", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "wrong");
    harness.controller.submit();
    await harness.reject();

    typeInto(harness, entry, "h");

    expect(harness.controller.fault()).toBe("");
  });

  test("moves focus back to the entry only on the next idle turn, because GTK refuses focus to an entry it still thinks is insensitive", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    harness.glib.runIdleCallbacks();
    entry.grab_focus.mockClear();

    harness.controller.focus();
    expect(entry.grab_focus).not.toHaveBeenCalled();
    harness.glib.runIdleCallbacks();
    expect(entry.grab_focus).toHaveBeenCalledOnce();
  });

  test("calls its success handler once when the attempt succeeds", async () => {
    const harness = await makeHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "hunter2");
    harness.controller.submit();
    await harness.accept();
    expect(harness.onSuccess).toHaveBeenCalledOnce();
  });
});

describe("the greeter", () => {
  test("accepts typing at once, because it has no compositor handshake to wait for", async () => {
    const harness = await greeterHarness();
    expect(harness.controller.phase()).toBe("locked");
  });
});

describe("the session lock", () => {
  test("does not unlock on a late PAM success after the compositor already unlocked", async () => {
    const harness = await lockHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "hunter2");
    harness.controller.submit();

    harness.lock.unlockSignalled();
    await harness.accept();

    expect(harness.onSuccess).not.toHaveBeenCalled();
  });

  test("forgets the typed password when the compositor unlocks, so it does not linger until the next lock", async () => {
    const harness = await lockHarness();
    const entry = fakeEntry();
    harness.controller.register(entry as never);
    typeInto(harness, entry, "hunter2");

    harness.lock.unlockSignalled();

    expect(harness.controller.password()).toBe("");
  });

  test("focuses its entries once the lock is acquired, because the compositor decides which monitor's lock surface gets the keys", async () => {
    vi.resetModules();
    const glib = await import("./stubs/gi/GLib.ts");
    const lock = await lockController(() => {});
    const entry = fakeEntry();
    lock.register(entry as never);
    lock.acquire();
    lock.acquired();
    glib.runIdleCallbacks();
    expect(entry.grab_focus).toHaveBeenCalledOnce();
  });
});
