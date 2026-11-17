import type { StoragePort } from "./storage";

export function readStorageSnapshot(storage: StoragePort, keys: readonly string[]) {
  return new Map(keys.map(key => [key, storage.getItem(key)]));
}

export type StorageSnapshot = ReturnType<typeof readStorageSnapshot>;
export class StaleStorageSnapshot extends Error {
  constructor() { super("Saved data changed in another tab. Review the updated data and try again."); }
}

export function snapshotReader(snapshot: StorageSnapshot): Pick<StoragePort, "getItem"> {
  return { getItem: key => snapshot.get(key) ?? null };
}

export function writeStorageSnapshot<T>(
  storage: StoragePort,
  expected: StorageSnapshot,
  write: (port: StoragePort) => T,
) {
  const snapshot = new Map(expected);
  const result = write({
    ...snapshotReader(expected),
    setItem(key, value) {
      if ([...expected].some(([name, raw]) => storage.getItem(name) !== raw)) throw new StaleStorageSnapshot();
      storage.setItem(key, value);
      snapshot.set(key, value);
    },
  });
  return { result, snapshot };
}

export function watchLocalStorage(keys: readonly string[], refresh: () => void) {
  function handle(event: StorageEvent) {
    if (event.storageArea === window.localStorage && (event.key === null || keys.includes(event.key))) refresh();
  }
  window.addEventListener("storage", handle);
  return () => window.removeEventListener("storage", handle);
}
