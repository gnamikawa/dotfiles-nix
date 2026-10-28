import { Gdk } from "ags/gtk4";

export function currentMonitors(): Set<Gdk.Monitor> {
  const model = Gdk.Display.get_default()?.get_monitors();
  const monitors = new Set<Gdk.Monitor>();
  if (!model) return monitors;
  for (let index = 0; index < model.get_n_items(); index += 1) {
    const monitor = model.get_item(index) as Gdk.Monitor | null;
    if (monitor) monitors.add(monitor);
  }
  return monitors;
}

export function findPrimaryMonitor(
  among?: Iterable<Gdk.Monitor>,
): Gdk.Monitor | undefined {
  const live = currentMonitors();
  const candidates = among
    ? [...among].filter((monitor) => live.has(monitor))
    : [...live];
  return (
    candidates.find((monitor) => {
      const geometry = monitor.get_geometry();
      return geometry.x === 0 && geometry.y === 0;
    }) ?? candidates[0]
  );
}
