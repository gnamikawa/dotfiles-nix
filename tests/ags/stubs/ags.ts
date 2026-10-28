export type Accessor<T> = (() => T) & {
  get: () => T;
  subscribe: (callback: () => void) => () => void;
};

function accessor<T>(read: () => T, subscribers: Set<() => void>): Accessor<T> {
  return Object.assign(() => read(), {
    get: read,
    subscribe: (callback: () => void) => {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
  });
}

export function createState<T>(initial: T): [Accessor<T>, (next: T) => void] {
  let value = initial;
  const subscribers = new Set<() => void>();
  return [
    accessor(() => value, subscribers),
    (next: T) => {
      value = next;
      for (const callback of subscribers) callback();
    },
  ];
}

export function createComputed<T>(compute: () => T): Accessor<T> {
  return accessor(compute, new Set());
}
