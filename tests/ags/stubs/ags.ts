export type Accessor<T> = (() => T) & {
  get: () => T;
  peek: () => T;
  subscribe: (callback: () => void) => () => void;
};

type Setter<T> = (next: T | ((previous: T) => T)) => void;

function accessor<T>(
  read: () => T,
  subscribers: Set<() => void>,
  onFirstSubscriber: () => void = () => {},
): Accessor<T> {
  return Object.assign(() => read(), {
    get: read,
    peek: read,
    subscribe: (callback: () => void) => {
      if (subscribers.size === 0) onFirstSubscriber();
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
  });
}

function settable<T>(initial: T) {
  let value = initial;
  const subscribers = new Set<() => void>();
  const set: Setter<T> = (next) => {
    value =
      typeof next === "function" ? (next as (previous: T) => T)(value) : next;
    for (const callback of [...subscribers]) callback();
  };
  return { read: () => value, set, subscribers };
}

export function createState<T>(initial: T): [Accessor<T>, Setter<T>] {
  const state = settable(initial);
  return [accessor(state.read, state.subscribers), state.set];
}

export function createComputed<T>(compute: () => T): Accessor<T> {
  return accessor(compute, new Set());
}

export function createExternal<T>(
  initial: T,
  producer: (set: Setter<T>) => () => void,
): Accessor<T> {
  const state = settable(initial);
  return accessor(state.read, state.subscribers, () => producer(state.set));
}
