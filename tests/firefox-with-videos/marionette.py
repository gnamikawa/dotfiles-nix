import contextlib
import json
import os
import socket
import subprocess
import time

PORT = 2828


def connect():
    """Return a socket to Marionette once Firefox listens."""
    for _ in range(300):
        try:
            return socket.create_connection(("127.0.0.1", PORT), timeout=40)
        except OSError:
            time.sleep(0.1)
    raise SystemExit("Firefox never opened its Marionette port")


def receive(connection):
    """Read one length-prefixed Marionette message."""
    length = b""
    while not length.endswith(b":"):
        length += connection.recv(1)
    body = b""
    while len(body) < int(length[:-1]):
        body += connection.recv(int(length[:-1]) - len(body))
    return json.loads(body)


def call(connection, name, params):
    """Send one Marionette command and return its result."""
    body = json.dumps([0, 1, name, params]).encode()
    connection.sendall(str(len(body)).encode() + b":" + body)
    _, _, error, result = receive(connection)
    if error:
        raise SystemExit(f"{name}: {error}")
    return result


@contextlib.contextmanager
def firefox_chrome(firefox):
    """Run Firefox headless and yield a function that runs a chrome script."""
    profile = os.path.join(os.environ["TMPDIR"], "profile")
    os.makedirs(profile)
    with open(os.path.join(profile, "user.js"), "w") as prefs:
        prefs.write('user_pref("media.autoplay.default", 0);\n')
    browser = subprocess.Popen(
        [firefox, "--headless", "--no-remote", "--profile", profile]
        + ["--marionette", "about:blank"]
    )
    try:
        connection = connect()
        receive(connection)
        call(connection, "WebDriver:NewSession", {})
        call(connection, "Marionette:SetContext", {"value": "chrome"})

        def run(script, *arguments):
            """Run an async chrome script and return what it hands to done."""
            params = {"script": script, "args": list(arguments)}
            return call(connection, "WebDriver:ExecuteAsyncScript", params)["value"]

        yield run
    finally:
        browser.kill()
