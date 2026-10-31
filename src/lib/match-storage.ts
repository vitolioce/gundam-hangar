import {
  matchStoreSchema,
  MAX_MATCH_BYTES,
  type MatchStore,
} from "../domain/match";
import type { StoragePort } from "./storage";
export const MATCH_STORAGE_KEY = "hangar.match.v1";
export function clearMatchStorage(storage: { removeItem(key: string): void }) {
  storage.removeItem(MATCH_STORAGE_KEY);
}
export function loadMatch(storage: StoragePort): MatchStore | null {
  const raw = storage.getItem(MATCH_STORAGE_KEY);
  if (raw === null) return null;
  if (new TextEncoder().encode(raw).length > MAX_MATCH_BYTES)
    throw new Error("Saved match exceeds the supported size.");
  return matchStoreSchema.parse(JSON.parse(raw));
}
export function saveMatch(storage: StoragePort, store: MatchStore): MatchStore {
  const checked = matchStoreSchema.parse(store);
  let json = JSON.stringify(checked);
  while (
    new TextEncoder().encode(json).length > MAX_MATCH_BYTES &&
    checked.undo.length
  ) {
    checked.undo.pop();
    json = JSON.stringify(checked);
  }
  if (new TextEncoder().encode(json).length > MAX_MATCH_BYTES)
    throw new Error("Match too large to save. Export a backup.");
  storage.setItem(MATCH_STORAGE_KEY, json);
  return checked;
}
