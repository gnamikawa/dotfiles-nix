export type Accessor<T> = () => T;

export function createState<T>(initial: T): [Accessor<T>, (next: T) => void] {
  let value = initial;
  return [
    () => value,
    (next: T) => {
      value = next;
    },
  ];
}

export function createComputed<T>(compute: () => T): Accessor<T> {
  return compute;
}
