import app from "ags/gtk4/app";
import mountDesktop from "./desktop/Desktop";
import { createRequestHandler } from "./common/requests";
import { startWindowOrchestrator } from "./services/window-orchestrator";

startWindowOrchestrator();

app.start({
  css: `${SRC}/style.css`,
  gtkTheme: "Adwaita",
  requestHandler: createRequestHandler(Date.now),
  main: () => mountDesktop(),
});
