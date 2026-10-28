import GLib from "gi://GLib";

function readOrEmpty(path: string): string {
  try {
    const [ok, bytes] = GLib.file_get_contents(path);
    return ok ? new TextDecoder().decode(bytes).trim() : "";
  } catch {
    return "";
  }
}

export const host = GLib.get_host_name();
export const kernel = readOrEmpty("/proc/sys/kernel/osrelease");
export const nixosVersion = readOrEmpty("/run/current-system/nixos-version");

export const generation = (() => {
  try {
    const m = GLib.file_read_link("/nix/var/nix/profiles/system").match(
      /system-(\d+)-link/,
    );
    return m ? m[1] : "?";
  } catch {
    return "?";
  }
})();

export function uptime(): string {
  const secs = Number(readOrEmpty("/proc/uptime").split(" ")[0]);
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function battery(): { pct: number; charging: boolean } | null {
  const dir = "/sys/class/power_supply";
  try {
    const d = GLib.Dir.open(dir, 0);
    let name: string | null;
    while ((name = d.read_name()) !== null) {
      if (readOrEmpty(`${dir}/${name}/type`) !== "Battery") continue;
      const pct = Number(readOrEmpty(`${dir}/${name}/capacity`));
      const charging = readOrEmpty(`${dir}/${name}/status`) === "Charging";
      return { pct, charging };
    }
  } catch {
    return null;
  }
  return null;
}
