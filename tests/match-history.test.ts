import { describe, expect, it } from "vitest";
import { createBuild, setQuantity } from "../src/domain/builds";
import { closeMatch, createMatch, matchFile, type MatchStore } from "../src/domain/match";
import { cards } from "./fixtures/bandai";
import { MATCH_STORAGE_KEY, loadMatch } from "../src/lib/match-storage";
import { MATCH_HISTORY_KEY, MAX_MATCH_HISTORY_COUNT, emptyMatchHistory, loadMatchHistory, saveMatchHistory, storeMatch, selectMatch, removeMatch } from "../src/lib/match-history";

function record(name: string): MatchStore {
  const unit = cards.find(card => card.code === "ST01-U01")!;
  const force = setQuantity(createBuild("squad"), unit.id, 1);
  return { ...matchFile(createMatch(force, cards, { name })), undo: [] };
}
function memory() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } };
}

describe("atomic saved match history", () => {
  it("reads a legacy record without writing and migrates on the first successful save", () => {
    const storage = memory(), legacy = record("Legacy"), next = record("Next");
    const raw = JSON.stringify(legacy);
    storage.values.set(MATCH_STORAGE_KEY, raw);
    const loaded = loadMatchHistory(storage);
    expect(loaded.records).toEqual([legacy]);
    expect(storage.getItem(MATCH_HISTORY_KEY)).toBeNull();
    saveMatchHistory(storage, storeMatch(loaded, next));
    expect(loadMatchHistory(storage).records.map(item => item.match.name)).toEqual(["Next", "Legacy"]);
    expect(storage.getItem(MATCH_STORAGE_KEY)).toBe(raw);
    expect(loadMatch(storage)?.match.id).toBe(next.match.id);
  });
  it("updates one game without mixing histories and resumes closed results", () => {
    const a = record("A"), b = record("B");
    const closed = { ...matchFile(closeMatch(a.match)), undo: [] };
    let history = storeMatch(storeMatch(emptyMatchHistory(), closed), b);
    history = storeMatch(history, { ...b, undo: [b.match], match: { ...b.match, notes: "changed" } });
    expect(history.records.find(item => item.match.id === a.match.id)).toEqual(closed);
    expect(history.records.find(item => item.match.id === b.match.id)?.undo).toEqual([b.match]);
    expect(selectMatch(history, a.match.id).activeId).toBe(a.match.id);
    expect(selectMatch(history, a.match.id).records.find(item => item.match.id === a.match.id)?.undo).toEqual([]);
    expect(() => selectMatch(history, "missing")).toThrow("no longer available");
  });
  it("deletes only the selected match and never resurrects the retained legacy record", () => {
    const storage = memory(), a = record("A"), b = record("B");
    storage.values.set(MATCH_STORAGE_KEY, JSON.stringify(a));
    const history = storeMatch(storeMatch(emptyMatchHistory(), a), b);
    const withoutInactive = removeMatch(history, a.match.id);
    expect(withoutInactive.activeId).toBe(b.match.id);
    saveMatchHistory(storage, removeMatch(withoutInactive, b.match.id));
    expect(loadMatch(storage)).toBeNull();
    expect(loadMatchHistory(storage).records).toEqual([]);
    expect(storage.getItem(MATCH_STORAGE_KEY)).not.toBeNull();
  });
  it("preserves stored and in-memory records when an atomic write fails", () => {
    const storage = memory(), a = record("A"), b = record("B");
    const before = saveMatchHistory(storage, storeMatch(emptyMatchHistory(), a));
    const original = storage.getItem(MATCH_HISTORY_KEY);
    const blocked = { getItem: storage.getItem, setItem: () => { throw new Error("quota"); } };
    expect(() => saveMatchHistory(blocked, storeMatch(before, b))).toThrow("quota");
    expect(storage.getItem(MATCH_HISTORY_KEY)).toBe(original);
    expect(before.records).toEqual([a]);
  });
  it("refuses corrupt history and count overflow without falling back or deleting records", () => {
    const storage = memory();
    storage.values.set(MATCH_STORAGE_KEY, JSON.stringify(record("Legacy")));
    storage.values.set(MATCH_HISTORY_KEY, "{broken");
    expect(() => loadMatchHistory(storage)).toThrow();
    expect(storage.getItem(MATCH_HISTORY_KEY)).toBe("{broken");
    let history = emptyMatchHistory();
    for (let i = 0; i <= MAX_MATCH_HISTORY_COUNT; i++) history = storeMatch(history, record(`Game ${i}`));
    expect(() => saveMatchHistory(storage, history)).toThrow("history is full");
    expect(history.records).toHaveLength(MAX_MATCH_HISTORY_COUNT + 1);
    expect(storage.getItem(MATCH_HISTORY_KEY)).toBe("{broken");
  });
});
