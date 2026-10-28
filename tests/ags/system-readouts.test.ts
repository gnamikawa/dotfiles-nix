import { describe, expect, test, vi } from "vitest";

async function freshGLib() {
  vi.resetModules();
  return import("./stubs/gi/GLib.ts");
}

describe("the status rail's system readouts", () => {
  test("survive an unreadable system profile, because a crash at load once made greetd respawn a dying greeter every three seconds", async () => {
    await freshGLib();
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    expect(sysinfo.generation).toBe("?");
  });

  test("read the system generation from the profile link", async () => {
    const glib = await freshGLib();
    glib.fakeLinks.set("/nix/var/nix/profiles/system", "system-412-link");
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    expect(sysinfo.generation).toBe("412");
  });

  test("read only world-readable system paths (/proc, /sys, /run and the system profile link), because the greeter's user has no home and no session bus", async () => {
    const glib = await freshGLib();
    glib.fakeDirectories.set("/sys/class/power_supply", ["BAT0"]);
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    sysinfo.uptime();
    sysinfo.battery();
    expect(glib.readPaths.length).toBeGreaterThan(0);
    for (const path of glib.readPaths) {
      expect(path).toMatch(/^\/(proc|sys|run|nix\/var\/nix\/profiles)\//);
    }
  });

  test("show uptime as its two largest units", async () => {
    const glib = await freshGLib();
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    for (const [seconds, shown] of [
      ["277200.5 0", "3d 5h"],
      ["15120 0", "4h 12m"],
      ["420 0", "7m"],
    ]) {
      glib.fakePseudoFiles.set("/proc/uptime", seconds!);
      expect(sysinfo.uptime()).toBe(shown);
    }
  });

  test("report no battery on a desktop, so the rail hides the row", async () => {
    const glib = await freshGLib();
    glib.fakeDirectories.set("/sys/class/power_supply", []);
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    expect(sysinfo.battery()).toBeNull();
  });

  test("report the first battery's charge and whether it is charging", async () => {
    const glib = await freshGLib();
    glib.fakeDirectories.set("/sys/class/power_supply", ["AC", "BAT0"]);
    glib.fakePseudoFiles.set("/sys/class/power_supply/AC/type", "Mains");
    glib.fakePseudoFiles.set("/sys/class/power_supply/BAT0/type", "Battery");
    glib.fakePseudoFiles.set("/sys/class/power_supply/BAT0/capacity", "81");
    glib.fakePseudoFiles.set("/sys/class/power_supply/BAT0/status", "Charging");
    const sysinfo =
      await import("../../assets/home/.config/ags/common/sysinfo.ts");
    expect(sysinfo.battery()).toEqual({ pct: 81, charging: true });
  });
});

describe("choosing the primary monitor", () => {
  async function loadMonitors(...monitors: [string, number, number][]) {
    vi.resetModules();
    const gtk = await import("./stubs/ags-gtk4.ts");
    gtk.fakeDisplay.monitors = monitors.map(([name, x, y]) =>
      gtk.fakeMonitor(name, x, y),
    );
    const module =
      await import("../../assets/home/.config/ags/common/monitors.ts");
    return { module, live: gtk.fakeDisplay.monitors };
  }

  test("picks the monitor at 0,0, not the one GDK lists first, because system-nix pins the primary output there and driver order is arbitrary", async () => {
    const { module } = await loadMonitors(["left", -1920, 0], ["main", 0, 0]);
    expect(module.findPrimaryMonitor()?.name).toBe("main");
  });

  test("falls back to the first monitor when none sits at 0,0, as on a VM or before Hyprland applies the layout", async () => {
    const { module } = await loadMonitors(["a", 100, 0], ["b", 2000, 0]);
    expect(module.findPrimaryMonitor()?.name).toBe("a");
  });

  test("ignores a tracked monitor that has gone away, so a stale surface cannot keep the primary role", async () => {
    const { module, live } = await loadMonitors(["remaining", 1920, 0]);
    const gone = {
      name: "gone",
      get_geometry: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    };
    expect(
      module.findPrimaryMonitor([gone as never, live[0] as never])?.name,
    ).toBe("remaining");
  });
});

describe("Lucide icons", () => {
  test("load straight from the geistdesign package's SVG files, bypassing GTK's icon theme", async () => {
    vi.resetModules();
    const icons = await import("../../assets/home/.config/ags/common/icons.ts");
    expect(icons.lucideIcon("wifi")).toEqual({
      iconPath: "/home/test/.local/share/geistdesign/icons/lucide/wifi.svg",
    });
  });

  test("repaint the image whenever the bound name changes, because a declarative iconName binding never repainted a Gtk.Image", async () => {
    vi.resetModules();
    const { createState } = await import("./stubs/ags.ts");
    const icons = await import("../../assets/home/.config/ags/common/icons.ts");
    const painted: unknown[] = [];
    const image = { set_from_gicon: (icon: unknown) => painted.push(icon) };
    const [name, setName] = createState("wifi");

    icons.bindLucideIcon(image as never, name as never);
    setName("wifi-off");

    expect(painted).toEqual([
      { iconPath: "/home/test/.local/share/geistdesign/icons/lucide/wifi.svg" },
      {
        iconPath:
          "/home/test/.local/share/geistdesign/icons/lucide/wifi-off.svg",
      },
    ]);
  });
});
