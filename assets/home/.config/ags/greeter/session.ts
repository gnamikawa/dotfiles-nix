import GLib from "gi://GLib";
import Greet from "gi://AstalGreet";

export const USER = "genzo";

const SESSION = "hyprland-uwsm.desktop";

const SESSIONS_DIR = "/run/current-system/sw/share/wayland-sessions";

export function sessionCommand(): string {
  const keyfile = new GLib.KeyFile();
  keyfile.load_from_file(`${SESSIONS_DIR}/${SESSION}`, GLib.KeyFileFlags.NONE);
  return keyfile.get_string("Desktop Entry", "Exec");
}

function send(request: Greet.Request): Promise<Greet.Response> {
  return new Promise((resolve, reject) => {
    request.send((_, res) => {
      try {
        resolve(request.send_finish(res));
      } catch (err) {
        reject(err);
      }
    });
  });
}

class Fault extends Error {}

async function converse(password: string): Promise<void> {
  let answered = false;
  let res = await send(Greet.CreateSession.new(USER));

  while (res instanceof Greet.AuthMessage) {
    const kind = res.get_message_type();

    if (
      kind === Greet.AuthMessageType.INFO ||
      kind === Greet.AuthMessageType.ERROR
    ) {
      console.error(`greetd: ${res.get_message()}`);
      res = await send(Greet.PostAuthMesssage.new(""));
      continue;
    }

    if (kind !== Greet.AuthMessageType.SECRET) {
      console.error(
        `greetd asked a non-secret prompt (${kind}): ${res.get_message()}`,
      );
      throw new Fault("could not sign in");
    }

    if (answered) {
      console.error(`greetd asked a second question: ${res.get_message()}`);
      throw new Fault("could not sign in");
    }

    answered = true;
    res = await send(Greet.PostAuthMesssage.new(password));
  }

  if (res instanceof Greet.Error) {
    console.error(`greetd refused the login: ${res.get_description()}`);
    throw new Fault(
      res.get_error_type() === Greet.ErrorType.AUTH_ERROR
        ? "authentication failed"
        : "could not sign in",
    );
  }
}

export async function login(password: string): Promise<void> {
  let argv: string[];
  try {
    argv = GLib.shell_parse_argv(sessionCommand())[1]!;
  } catch (err) {
    console.error(`${SESSION}: ${err}`);
    throw "no session to start";
  }

  try {
    await converse(password);
    const started = await send(Greet.StartSession.new(argv, []));
    if (started instanceof Greet.Error) {
      console.error(`greetd: ${started.get_description()}`);
      throw new Fault("could not start the session");
    }
  } catch (err) {
    send(Greet.CancelSession.new()).catch((e) => console.error(`cancel: ${e}`));
    if (err instanceof Fault) throw err.message;
    console.error(`login: ${err}`);
    throw "could not reach greetd";
  }
}
