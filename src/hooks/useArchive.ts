import { useEffect, useState } from "react";
import type { Build } from "../domain/schemas";
import { loadBuilds, saveBuilds, STORAGE_KEY } from "../lib/storage";
import { downloadText } from "../lib/files";
import {
  readStorageSnapshot, snapshotReader, StaleStorageSnapshot, watchLocalStorage, writeStorageSnapshot, type StorageSnapshot,
} from "../lib/storage-snapshot";

const keys = [STORAGE_KEY];

export function useArchive() {
  const [builds, setBuilds] = useState<Build[]>([]);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<StorageSnapshot | null>(null);
  function refresh() {
    try {
      const observed = readStorageSnapshot(window.localStorage, keys);
      setSnapshot(observed);
      setBuilds(loadBuilds(snapshotReader(observed)));
      setBlocked(false);
      setError("");
    } catch {
      setBlocked(true);
      setError(
        "Unable to read the local archive. The original data has not been overwritten. Export it before resetting.",
      );
    }
    setReady(true);
  }
  useEffect(() => {
    refresh();
    return watchLocalStorage(keys, refresh);
  }, []);
  function update(next: Build[]) {
    if (!ready || blocked || !snapshot)
      throw new Error(
        "Archive unavailable. Recover or reset the saved data before continuing.",
      );
    // Non si aggiorna lo stato se il browser rifiuta il salvataggio: nessun falso successo.
    try {
      setSnapshot(writeStorageSnapshot(window.localStorage, snapshot, port => saveBuilds(port, next)).snapshot);
    } catch (error) {
      if (error instanceof StaleStorageSnapshot) {
        refresh();
        throw error;
      }
      setError(
        "Unable to save: storage is full or localStorage is unavailable. Export your archive and check your browser settings.",
      );
      throw new Error("Unable to save locally.");
    }
    setBuilds(next);
    setError("");
  }
  function recoverRaw() {
    try {
      downloadText(
        window.localStorage.getItem(STORAGE_KEY) ?? "",
        "hangar-recupero-originale.json",
      );
    } catch {
      setError(
        "The browser also prevents reading the saved data. Check your local storage settings.",
      );
    }
  }
  function reset() {
    if (!blocked) return;
    try {
      if (!snapshot) throw new Error("Unable to read saved data.");
      setSnapshot(writeStorageSnapshot(window.localStorage, snapshot, port => saveBuilds(port, [])).snapshot);
      setBuilds([]);
      setBlocked(false);
      setError("");
    } catch (error) {
      if (error instanceof StaleStorageSnapshot) {
        refresh();
        setError(error.message);
        return;
      }
      setError(
        "Unable to initialize localStorage. Enable local storage in your browser settings.",
      );
    }
  }
  return { builds, ready, blocked, error, update, recoverRaw, reset };
}
