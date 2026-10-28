import { beforeEach, describe, expect, test, vi } from "vitest";

const SESSION_ENTRY =
  "/run/current-system/sw/share/wayland-sessions/hyprland-uwsm.desktop";

async function loadSession(replies: unknown[]) {
  vi.resetModules();
  const greet = await import("./stubs/gi/AstalGreet.ts");
  const glib = await import("./stubs/gi/GLib.ts");
  glib.fakeKeyFiles.set(SESSION_ENTRY, {
    "Desktop Entry/Exec": "/nix/store/uwsm/bin/uwsm start hyprland.desktop",
  });
  greet.fakeGreetd.sent = [];
  greet.fakeGreetd.replies = replies;
  greet.fakeGreetd.failSocket = false;
  const session =
    await import("../../assets/home/.config/ags/greeter/session.ts");
  return { session, greet, sent: () => greet.fakeGreetd.sent };
}

async function secretPrompt() {
  const greet = await import("./stubs/gi/AstalGreet.ts");
  return new greet.AuthMessage(greet.AuthMessageType.SECRET, "Password:");
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("logging in through greetd", () => {
  test("opens a session for genzo, the only account with a graphical session, and answers the password prompt", async () => {
    const { session, sent } = await loadSession([]);
    const { fakeGreetd } = await import("./stubs/gi/AstalGreet.ts");
    fakeGreetd.replies.push(await secretPrompt());

    await session.login("hunter2");

    expect(sent().slice(0, 2)).toEqual([
      { kind: "CreateSession", payload: "genzo" },
      { kind: "PostAuthMessage", payload: "hunter2" },
    ]);
  });

  test("starts the uwsm session from its desktop entry's Exec line, so uwsm updates need no greeter rebuild", async () => {
    const { session, sent } = await loadSession([]);
    await session.login("hunter2");
    expect(sent().at(-1)).toEqual({
      kind: "StartSession",
      payload: {
        argv: ["/nix/store/uwsm/bin/uwsm", "start", "hyprland.desktop"],
        env: [],
      },
    });
  });

  test("rejects a refused password instead of finishing cleanly, because a swallowed refusal made the greeter quit and drop the seat to a black screen", async () => {
    const { session, greet } = await loadSession([]);
    greet.fakeGreetd.replies.push(
      await secretPrompt(),
      new greet.GreetError(greet.ErrorType.AUTH_ERROR, "pam failed"),
    );
    await expect(session.login("wrong")).rejects.toBe("authentication failed");
  });

  test("logs the refusal with the fixed phrase the system-nix VM test looks for", async () => {
    const { session, greet } = await loadSession([]);
    greet.fakeGreetd.replies.push(
      await secretPrompt(),
      new greet.GreetError(greet.ErrorType.AUTH_ERROR, "pam failed"),
    );
    await session.login("wrong").catch(() => {});
    expect(console.error).toHaveBeenCalledWith(
      "greetd refused the login: pam failed",
    );
  });

  test("cancels the half-open session after any failure, because greetd refuses a new session while one is being configured", async () => {
    const { session, greet, sent } = await loadSession([]);
    greet.fakeGreetd.replies.push(
      await secretPrompt(),
      new greet.GreetError(greet.ErrorType.AUTH_ERROR, "pam failed"),
    );
    await session.login("wrong").catch(() => {});
    await Promise.resolve();
    expect(sent().at(-1)?.kind).toBe("CancelSession");
  });

  test("answers an informational message with an empty reply, because greetd still expects one", async () => {
    const { session, greet, sent } = await loadSession([]);
    greet.fakeGreetd.replies.push(
      new greet.AuthMessage(
        greet.AuthMessageType.INFO,
        "password expires soon",
      ),
      await secretPrompt(),
    );
    await session.login("hunter2");
    expect(sent()[1]).toEqual({ kind: "PostAuthMessage", payload: "" });
    expect(sent()[2]).toEqual({ kind: "PostAuthMessage", payload: "hunter2" });
  });

  test("never posts the password to a prompt not marked secret, because greetd may be asking for something else", async () => {
    const { session, greet, sent } = await loadSession([]);
    greet.fakeGreetd.replies.push(
      new greet.AuthMessage(greet.AuthMessageType.VISIBLE, "Token:"),
    );
    await expect(session.login("hunter2")).rejects.toBe("could not sign in");
    expect(sent().some((request) => request.payload === "hunter2")).toBe(false);
  });

  test("refuses a second question after the password, because the screen holds only one secret and would otherwise loop", async () => {
    const { session, greet } = await loadSession([]);
    greet.fakeGreetd.replies.push(await secretPrompt(), await secretPrompt());
    await expect(session.login("hunter2")).rejects.toBe("could not sign in");
  });

  test("reports an unreachable greetd as its own fault", async () => {
    const { session, greet } = await loadSession([]);
    greet.fakeGreetd.failSocket = true;
    await expect(session.login("hunter2")).rejects.toBe(
      "could not reach greetd",
    );
  });
});
