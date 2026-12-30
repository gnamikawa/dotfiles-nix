import Gio from "gi://Gio?version=2.0";
import GLib from "gi://GLib?version=2.0";

export type FirefoxWindow = { title: string; onlyPoppedOutVideos: boolean };
const ANSWER_TIMEOUT_S = 60;

export type Question = "windows" | "pop-out" | "close";

export function askFirefox(
  pid: number,
  question: Question,
): Promise<FirefoxWindow[]> {
  const socket = `${GLib.get_user_runtime_dir()}/firefox-pips-${pid}.sock`;
  return new Promise((resolve) => {
    const client = new Gio.SocketClient({ timeout: ANSWER_TIMEOUT_S });
    client.connect_async(
      Gio.UnixSocketAddress.new(socket),
      null,
      (_client, connecting) => {
        try {
          const connection = client.connect_finish(connecting);
          connection
            .get_output_stream()
            .write_all(new TextEncoder().encode(`${question}\n`), null);
          const reader = Gio.DataInputStream.new(connection.get_input_stream());
          reader.read_line_async(
            GLib.PRIORITY_DEFAULT,
            null,
            (_reader, reading) => {
              try {
                const [line] = reader.read_line_finish_utf8(reading);
                resolve(JSON.parse(line ?? "[]"));
              } catch {
                resolve([]);
              } finally {
                connection.close(null);
              }
            },
          );
        } catch {
          resolve([]);
        }
      },
    );
  });
}
