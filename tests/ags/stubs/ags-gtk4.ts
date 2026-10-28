export type FakeMonitor = {
  name: string;
  get_geometry: () => { x: number; y: number; width: number; height: number };
};

export const fakeDisplay = {
  monitors: [] as FakeMonitor[],
};

export function fakeMonitor(name: string, x: number, y: number): FakeMonitor {
  return {
    name,
    get_geometry: () => ({ x, y, width: 1920, height: 1080 }),
  };
}

export const Gtk = {};
export const Astal = {};
export const Gdk = {
  Display: {
    get_default: () => ({
      get_monitors: () => ({
        get_n_items: () => fakeDisplay.monitors.length,
        get_item: (index: number) => fakeDisplay.monitors[index] ?? null,
      }),
    }),
  },
};
