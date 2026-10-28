import AstalHyprland from "gi://AstalHyprland";
import {
  cyclePrimaryPip,
  handle as handleFirefoxPip,
} from "./policies/firefox-pip";

export { cyclePrimaryPip };

type Policy = (client: AstalHyprland.Client) => void;

const POLICIES: Policy[] = [handleFirefoxPip];

let started = false;

export function startWindowOrchestrator(): void {
  if (started) return;
  started = true;

  const hyprland = AstalHyprland.get_default();
  hyprland.connect("client-added", (_h, client: AstalHyprland.Client) => {
    for (const policy of POLICIES) {
      try {
        policy(client);
      } catch (err) {
        console.error("window-orchestrator: policy threw", err);
      }
    }
  });
}
