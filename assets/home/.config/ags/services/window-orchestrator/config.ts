import GLib from "gi://GLib?version=2.0";
import Gio from "gi://Gio?version=2.0";

export interface MonitorConfig {
  satellite?: string;
}

export interface WindowOrchestratorConfig {
  monitors?: MonitorConfig;
}

const CONFIG_PATH = `${GLib.get_user_config_dir()}/generated/ags/window-orchestrator.json`;

export function loadConfig(): WindowOrchestratorConfig {
  const file = Gio.File.new_for_path(CONFIG_PATH);
  if (!file.query_exists(null)) return {};

  try {
    const [ok, bytes] = file.load_contents(null);
    if (!ok) return {};
    const text = new TextDecoder("utf-8").decode(bytes);
    return JSON.parse(text) as WindowOrchestratorConfig;
  } catch (err) {
    console.error(`window-orchestrator: failed to parse ${CONFIG_PATH}:`, err);
    return {};
  }
}
