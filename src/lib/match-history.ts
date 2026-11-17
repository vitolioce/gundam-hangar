import { z } from "zod";
import { GAME } from "../domain/schemas";
import { matchStoreSchema, MAX_MATCH_BYTES, type MatchStore } from "../domain/match";
import type { StoragePort } from "./storage";

export const MATCH_HISTORY_KEY = "hangar.match-history.v1";
export const LEGACY_MATCH_KEY = "hangar.match.v1";
export const MAX_MATCH_HISTORY_COUNT = 50;
export const MAX_MATCH_HISTORY_BYTES = 10_000_000;
const historySchema = z.object({
  schemaVersion: z.literal(1),
  game: z.literal(GAME),
  activeId: z.string().min(1).nullable(),
  records: z.array(matchStoreSchema).max(MAX_MATCH_HISTORY_COUNT),
}).strict().superRefine((value, ctx) => {
  const ids = value.records.map(record => record.match.id);
  if (new Set(ids).size !== ids.length)
    ctx.addIssue({ code: "custom", message: "Duplicate matches in history." });
  if (value.activeId !== null && !ids.includes(value.activeId))
    ctx.addIssue({ code: "custom", message: "The active match is missing from history." });
});
export type MatchHistory = z.infer<typeof historySchema>;
export const emptyMatchHistory = (): MatchHistory => ({ schemaVersion: 1, game: GAME, activeId: null, records: [] });

export function loadMatchHistory(storage: Pick<StoragePort, "getItem">): MatchHistory {
  const raw = storage.getItem(MATCH_HISTORY_KEY);
  if (raw !== null) {
    if (new TextEncoder().encode(raw).length > MAX_MATCH_HISTORY_BYTES)
      throw new Error("Match history exceeds 10 MB. Export it before recovering storage.");
    return historySchema.parse(JSON.parse(raw));
  }
  const legacy = storage.getItem(LEGACY_MATCH_KEY);
  if (legacy === null) return emptyMatchHistory();
  if (new TextEncoder().encode(legacy).length > MAX_MATCH_BYTES)
    throw new Error("Saved match exceeds the supported size.");
  const record = matchStoreSchema.parse(JSON.parse(legacy));
  return { ...emptyMatchHistory(), activeId: record.match.id, records: [record] };
}

export function saveMatchHistory(storage: StoragePort, history: MatchHistory): MatchHistory {
  if (history.records.length > MAX_MATCH_HISTORY_COUNT)
    throw new Error("Match history is full (50 matches). Export and delete an old match before starting another.");
  const checked = historySchema.parse(history);
  for (const record of checked.records) {
    if (new TextEncoder().encode(JSON.stringify(record)).length > MAX_MATCH_BYTES)
      throw new Error("A match exceeds 2 MB. Export a backup before continuing.");
  }
  const json = JSON.stringify(checked);
  if (new TextEncoder().encode(json).length > MAX_MATCH_HISTORY_BYTES)
    throw new Error("Match history exceeds 10 MB. Export and delete old matches before continuing.");
  // A single write commits the active selection and all histories atomically.
  storage.setItem(MATCH_HISTORY_KEY, json);
  return checked;
}

export function storeMatch(history: MatchHistory, record: MatchStore): MatchHistory {
  const checked = matchStoreSchema.parse(record);
  while (new TextEncoder().encode(JSON.stringify(checked)).length > MAX_MATCH_BYTES && checked.undo.length)
    checked.undo.pop();
  return { ...history, activeId: checked.match.id,
    records: [checked, ...history.records.filter(item => item.match.id !== checked.match.id)] };
}

export function selectMatch(history: MatchHistory, id: string): MatchHistory {
  if (!history.records.some(record => record.match.id === id)) throw new Error("This saved match is no longer available.");
  return { ...history, activeId: id };
}

export function removeMatch(history: MatchHistory, id: string): MatchHistory {
  if (!history.records.some(record => record.match.id === id)) throw new Error("This saved match is no longer available.");
  return { ...history, activeId: history.activeId === id ? null : history.activeId,
    records: history.records.filter(record => record.match.id !== id) };
}
