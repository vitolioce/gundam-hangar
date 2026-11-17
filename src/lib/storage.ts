import { parseArchive, serializeArchive } from "../domain/builds";
import type { Build } from "../domain/schemas";

export const STORAGE_KEY = "hangar.archive.v1";
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export function loadBuilds(storage: Pick<StoragePort, "getItem">): Build[] {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? [] : parseArchive(raw).builds;
}
export function saveBuilds(storage: StoragePort, builds: Build[]): void {
  storage.setItem(STORAGE_KEY, serializeArchive(builds));
}
