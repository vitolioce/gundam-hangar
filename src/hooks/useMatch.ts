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
  MATCH_STORAGE_KEY,
  clearMatchStorage,
  loadMatch,
  saveMatch,
} from "../lib/match-storage";
import { downloadText } from "../lib/files";
export function useMatch() {
  const [store, setStore] = useState<MatchStore | null>(null);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      setStore(loadMatch(window.localStorage));
    } catch {
      setBlocked(true);
      setError(
        "Unable to read your saved match. Original data has been preserved. Export it before resetting.",
      );
    }
    setReady(true);
  }, []);
  function persist(next: MatchStore) {
    if (!ready || blocked)
      throw new Error("Recover or reset the saved match before continuing.");
    try {
      const saved = saveMatch(window.localStorage, next);
      setStore(saved);
      setError("");
    } catch {
      setError(
        "Unable to save the match. Storage may be full or unavailable; export your match before leaving.",
      );
      throw new Error(
        "The match could not be saved; the action was not applied.",
      );
    }
  }
  function start(match: Match) {
    persist({
      ...matchFile(match),
      undo: match.closedAt
        ? []
        : store
          ? [store.match, ...store.undo].slice(0, 20)
          : [],
    });
  }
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
      downloadText(
        window.localStorage.getItem(MATCH_STORAGE_KEY) ?? "",
        "hangar-match-original.json",
      );
    } catch {
      setError(
        "The browser also prevents reading the match. Check your browser storage settings.",
      );
    }
  }
  function clearStorage() {
    try {
      clearMatchStorage(window.localStorage);
      setStore(null);
      setBlocked(false);
      setError("");
    } catch {
      setError("Unable to reset match storage.");
      throw new Error(
        "Unable to reset match storage. Original data has not been discarded by the app.",
      );
    }
  }
  return {
    match: store?.match,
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
  };
}
