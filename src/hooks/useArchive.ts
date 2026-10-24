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
        "Archivio locale non leggibile. I dati originali non sono stati sovrascritti. Esportali prima di reinizializzare.",
      );
    }
    setReady(true);
  }, []);
  function update(next: Build[]) {
    if (!ready || blocked)
      throw new Error(
        "Archivio non disponibile. Recupera o reinizializza il salvataggio prima di continuare.",
      );
    // Non si aggiorna lo stato se il browser rifiuta il salvataggio: nessun falso successo.
    try {
      saveBuilds(window.localStorage, next);
    } catch {
      setError(
        "Salvataggio non riuscito: memoria piena o localStorage non disponibile. Esporta l’archivio e verifica le impostazioni del browser.",
      );
      throw new Error("Salvataggio locale non riuscito.");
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
        "Il browser impedisce anche la lettura del salvataggio. Verifica le impostazioni di archiviazione locale.",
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
        "Impossibile inizializzare localStorage. Abilita il salvataggio locale nelle impostazioni del browser.",
      );
    }
  }
  return { builds, ready, blocked, error, update, recoverRaw, reset };
}
