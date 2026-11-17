import { useEffect, useState } from "react";
import {
  applyMatchAction,
  closeMatch,
  matchFile,
  parseMatchFile,
  resetMatch,
  type Match,
  type MatchAction,
  type MatchStore,
  type Side,
} from "../domain/match";
import {
  MATCH_HISTORY_KEY, LEGACY_MATCH_KEY, emptyMatchHistory, loadMatchHistory,
  saveMatchHistory, storeMatch, selectMatch, removeMatch, type MatchHistory,
} from "../lib/match-history";
import { downloadText } from "../lib/files";
import {
  readStorageSnapshot, snapshotReader, StaleStorageSnapshot, watchLocalStorage, writeStorageSnapshot, type StorageSnapshot,
} from "../lib/storage-snapshot";

const keys = [MATCH_HISTORY_KEY, LEGACY_MATCH_KEY];
export function useMatch() {
  const [historyStore, setHistoryStore] = useState<MatchHistory>(emptyMatchHistory);
  const store = historyStore.records.find(record => record.match.id === historyStore.activeId) ?? null;
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<StorageSnapshot | null>(null);
  function refresh() {
    try {
      const observed = readStorageSnapshot(window.localStorage, keys);
      setSnapshot(observed);
      setHistoryStore(loadMatchHistory(snapshotReader(observed)));
      setBlocked(false);
      setError("");
    } catch {
      setBlocked(true);
      setError(
        "Unable to read your saved match. Original data has been preserved. Export it before resetting.",
      );
    }
    setReady(true);
  }
  useEffect(() => {
    refresh();
    return watchLocalStorage(keys, refresh);
  }, []);
  function commit(next: MatchHistory) {
    if (!ready || blocked || !snapshot)
      throw new Error("Recover or reset match history before continuing.");
    try {
      const saved = writeStorageSnapshot(window.localStorage, snapshot, port => saveMatchHistory(port, next));
      setSnapshot(saved.snapshot);
      setHistoryStore(saved.result);
      setError("");
    } catch (error) {
      if (error instanceof StaleStorageSnapshot) {
        refresh();
        throw error;
      }
      const message = error instanceof Error ? error.message : "Unable to save match history.";
      setError(`${message} Your saved matches have been preserved.`);
      throw new Error(`${message} The action was not applied.`);
    }
  }
  function persist(next: MatchStore) { commit(storeMatch(historyStore, next)); }
  function start(match: Match) {
    const candidate = historyStore.records.some(record => record.match.id === match.id)
      ? { ...match, id: crypto.randomUUID() } : match;
    persist({ ...matchFile(candidate), undo: [] });
  }
  function resume(id: string) { commit(selectMatch(historyStore, id)); }
  function deleteMatch(id: string) { commit(removeMatch(historyStore, id)); }
  function act(action: MatchAction) {
    if (!store) throw new Error("Start a match first.");
    persist({
      ...store,
      match: applyMatchAction(store.match, action),
      undo: [store.match, ...store.undo].slice(0, 20),
    });
  }
  function undo() {
    if (store?.match.closedAt)
      throw new Error("Closed matches cannot be edited with Undo.");
    if (store?.undo.length)
      persist({
        ...store,
        match: store.undo[0],
        undo: store.undo[0].closedAt ? [] : store.undo.slice(1),
      });
  }
  function saveCurrent() {
    if (!store) throw new Error("Start a match first.");
    persist({
      ...store,
      match: { ...store.match, updatedAt: new Date().toISOString() },
    });
  }
  function restart() {
    if (!store) throw new Error("Start a match first.");
    start(resetMatch(store.match));
  }
  function close(lastActor: Side | null) {
    if (!store) throw new Error("Start a match first.");
    persist({ ...matchFile(closeMatch(store.match, lastActor)), undo: [] });
  }
  function importFile(raw: string) {
    start(parseMatchFile(raw));
  }
  function recover() {
    try {
      const history = window.localStorage.getItem(MATCH_HISTORY_KEY);
      const legacy = window.localStorage.getItem(LEGACY_MATCH_KEY);
      downloadText(JSON.stringify({ history, legacy }, null, 2), "hangar-match-history-original.json");
    } catch {
      setError("The browser also prevents reading match history. Check your browser storage settings.");
    }
  }
  function clearStorage() {
    if (!blocked) return;
    // Explicit recovery can replace unreadable history. A persisted empty envelope
    // remains authoritative, so the retained legacy key cannot resurrect a game.
    try {
      if (!snapshot) throw new Error("Unable to read saved data.");
      const saved = writeStorageSnapshot(window.localStorage, snapshot, port => saveMatchHistory(port, emptyMatchHistory()));
      setSnapshot(saved.snapshot);
      setHistoryStore(saved.result);
      setBlocked(false);
      setError("");
    } catch (error) {
      if (error instanceof StaleStorageSnapshot) {
        refresh();
        throw error;
      }
      setError("Unable to reset match history. Your original data has been preserved.");
      throw new Error("Unable to reset match history. Your original data has been preserved.");
    }
  }
  function deleteCurrent() {
    if (!ready || blocked || !store) throw new Error("No readable saved match is available to delete.");
    deleteMatch(store.match.id);
  }
  return {
    match: store?.match,
    history: historyStore.records.map(record => record.match).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    resume,
    deleteMatch,
    ready,
    blocked,
    error,
    start,
    act,
    undo,
    canUndo: Boolean(store?.undo.length) && !store?.match.closedAt,
    saveCurrent,
    restart,
    close,
    importFile,
    recover,
    clearStorage,
    deleteCurrent,
  };
}
