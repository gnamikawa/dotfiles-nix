export class AuthMessage {
  constructor(
    private readonly type: number,
    private readonly message: string,
  ) {}
  get_message_type() {
    return this.type;
  }
  get_message() {
    return this.message;
  }
}

export class GreetError {
  constructor(
    private readonly type: number,
    private readonly description: string,
  ) {}
  get_error_type() {
    return this.type;
  }
  get_description() {
    return this.description;
  }
}

export class Success {}

export const AuthMessageType = { VISIBLE: 0, SECRET: 1, INFO: 2, ERROR: 3 };
export const ErrorType = { ERROR: 0, AUTH_ERROR: 1 };

export type SentRequest = { kind: string; payload: unknown };

export const fakeGreetd = {
  sent: [] as SentRequest[],
  replies: [] as unknown[],
  failSocket: false,
};

function request(kind: string, payload: unknown) {
  return {
    send(callback: (source: unknown, result: unknown) => void) {
      fakeGreetd.sent.push({ kind, payload });
      queueMicrotask(() => callback(null, null));
    },
    send_finish() {
      if (fakeGreetd.failSocket) throw new Error("socket closed");
      return fakeGreetd.replies.shift() ?? new Success();
    },
  };
}

export default {
  AuthMessage,
  Error: GreetError,
  AuthMessageType,
  ErrorType,
  CreateSession: { new: (user: string) => request("CreateSession", user) },
  PostAuthMesssage: {
    new: (response: string) => request("PostAuthMessage", response),
  },
  StartSession: {
    new: (argv: string[], env: string[]) =>
      request("StartSession", { argv, env }),
  },
  CancelSession: { new: () => request("CancelSession", null) },
};
