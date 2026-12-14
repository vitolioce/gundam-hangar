const retiredMatchKeys = ["hangar.match-history.v1", "hangar.match.v1"] as const;

/** Delete only the retired feature's records, never the build archive. */
export function clearRetiredMatches(storage: Pick<Storage, "removeItem">) {
  for (const key of retiredMatchKeys) storage.removeItem(key);
}
