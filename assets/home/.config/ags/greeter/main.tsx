import app from "ags/gtk4/app";
import Astal from "gi://Astal?version=4.0";
import Auth from "../components/auth/Auth";
import { findPrimaryMonitor } from "../common/monitors";
import { createGreeterController } from "./controller";
import css from "../components/auth/style.css";

app.start({
  instanceName: "greeter",
  css,
  main() {
    const primaryOnlySoTheWashReadsAsOneLamp = findPrimaryMonitor();
    const quitSoGreetdHandsOverTheSeat = () => app.quit();
    const controller = createGreeterController(quitSoGreetdHandsOverTheSeat);

    return (
      <window
        visible
        namespace="greeter"
        gdkmonitor={primaryOnlySoTheWashReadsAsOneLamp}
        layer={Astal.Layer.OVERLAY}
        exclusivity={Astal.Exclusivity.IGNORE}
        keymode={Astal.Keymode.EXCLUSIVE}
        anchor={
          Astal.WindowAnchor.TOP |
          Astal.WindowAnchor.BOTTOM |
          Astal.WindowAnchor.LEFT |
          Astal.WindowAnchor.RIGHT
        }
        application={app}
      >
        <Auth controller={controller} />
      </window>
    );
  },
});
