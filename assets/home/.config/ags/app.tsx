import app from "ags/gtk4/app";
import mountDesktop from "./desktop/Desktop";
import { createRequestHandler } from "./common/requests";
import { startBluetoothAgent } from "./services/bluetooth-agent";
import { startFirefoxPips } from "./services/firefox-pips";
import { startNotifications } from "./services/notifications";
import { startWindowOrchestrator } from "./services/window-orchestrator";

startWindowOrchestrator();
startFirefoxPips();
startBluetoothAgent();
startNotifications();

app.start({
  css: `${SRC}/style.css`,
  gtkTheme: "Adwaita",
  requestHandler: createRequestHandler(Date.now),
  main: () => mountDesktop(),
});
