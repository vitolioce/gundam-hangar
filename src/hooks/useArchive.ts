import { useEffect, useState } from "react";
import type { Build } from "../domain/schemas";
import { loadBuilds, saveBuilds, STORAGE_KEY } from "../lib/storage";
import { downloadText } from "../lib/files";

export function useArchive() {
  const [builds, setBuilds] = useState<Build[]>([]);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      setBuilds(loadBuilds(window.localStorage));
    } catch {
      setBlocked(true);
      setError(
        "Unable to read the local archive. The original data has not been overwritten. Export it before resetting.",
      );
    }
    setReady(true);
  }, []);
  function update(next: Build[]) {
    if (!ready || blocked)
      throw new Error(
        "Archive unavailable. Recover or reset the saved data before continuing.",
      );
    // Non si aggiorna lo stato se il browser rifiuta il salvataggio: nessun falso successo.
    try {
      saveBuilds(window.localStorage, next);
    } catch {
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
    try {
      saveBuilds(window.localStorage, []);
      setBuilds([]);
      setBlocked(false);
      setError("");
    } catch {
      setError(
        "Unable to initialize localStorage. Enable local storage in your browser settings.",
      );
    }
  }
  return { builds, ready, blocked, error, update, recoverRaw, reset };
}
