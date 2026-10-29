import { useEffect, useMemo, useState } from "react";
import { editableCatalog, emptyCatalogEdits, visibleCatalog, type CatalogEdits } from "../domain/catalog-editor";
import type { Card } from "../domain/schemas";
import { CATALOG_STORAGE_KEY, loadCatalogEdits, saveCatalogEdits } from "../lib/catalog-storage";
import { downloadText } from "../lib/files";

export function useCatalog(base: Card[], editingEnabled = true) {
  const [edits, setEdits] = useState(emptyCatalogEdits);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!editingEnabled) {
      setEdits(emptyCatalogEdits());
      setError("");
      setBlocked(false);
      setReady(true);
      return;
    }
    try {
      const saved = loadCatalogEdits(window.localStorage);
      editableCatalog(base, saved);
      setEdits(saved);
    } catch {
      setBlocked(true);
      setError("Modifiche del catalogo non leggibili. Il salvataggio originale è conservato: esportalo prima di ripristinare i dati iniziali.");
    }
    setReady(true);
  }, [base, editingEnabled]);
  const allCards = useMemo(() => editableCatalog(base, edits), [base, edits]);
  const cards = useMemo(() => visibleCatalog(base, edits), [base, edits]);
  function update(next: CatalogEdits) {
    if (!editingEnabled) throw new Error("Il catalogo pubblicato si aggiorna dai file del progetto.");
    if (!ready || blocked) throw new Error("Modifica del catalogo non disponibile: recupera prima il salvataggio locale.");
    editableCatalog(base, next);
    try { saveCatalogEdits(window.localStorage, next); }
    catch {
      const message = "Salvataggio non riuscito: spazio locale esaurito o archiviazione non disponibile. Riduci le immagini o esporta il catalogo. Le ultime modifiche non sono state salvate.";
      setError(message);
      throw new Error(message);
    }
    setEdits(next);
    setError("");
  }
  function recoverRaw() {
    try { downloadText(window.localStorage.getItem(CATALOG_STORAGE_KEY) ?? "", "hangar-catalogo-recupero.json"); }
    catch { setError("Il browser impedisce la lettura del catalogo locale."); }
  }
  function reset() {
    try {
      const empty = emptyCatalogEdits();
      saveCatalogEdits(window.localStorage, empty);
      setEdits(empty); setBlocked(false); setError("");
    } catch {
      const message = "Impossibile ripristinare il catalogo: archiviazione locale non disponibile.";
      setError(message); throw new Error(message);
    }
  }
  return { cards, allCards, edits, ready, blocked, error, update, recoverRaw, reset };
}
