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
      setError("Unable to read catalog edits. The original saved data is preserved: export it before resetting to the defaults.");
    }
    setReady(true);
  }, [base, editingEnabled]);
  const allCards = useMemo(() => editableCatalog(base, edits), [base, edits]);
  const cards = useMemo(() => visibleCatalog(base, edits), [base, edits]);
  function update(next: CatalogEdits) {
    if (!editingEnabled) throw new Error("The published catalog is updated through the project files.");
    if (!ready || blocked) throw new Error("Catalog editing unavailable. Recover the local saved data first.");
    editableCatalog(base, next);
    try { saveCatalogEdits(window.localStorage, next); }
    catch {
      const message = "Unable to save: local storage is full or unavailable. Reduce image sizes or export the catalog. Your latest changes have not been saved.";
      setError(message);
      throw new Error(message);
    }
    setEdits(next);
    setError("");
  }
  function recoverRaw() {
    try { downloadText(window.localStorage.getItem(CATALOG_STORAGE_KEY) ?? "", "hangar-catalog-recovery.json"); }
    catch { setError("The browser prevents reading the local catalog."); }
  }
  function reset() {
    try {
      const empty = emptyCatalogEdits();
      saveCatalogEdits(window.localStorage, empty);
      setEdits(empty); setBlocked(false); setError("");
    } catch {
      const message = "Unable to reset the catalog: local storage is unavailable.";
      setError(message); throw new Error(message);
    }
  }
  return { cards, allCards, edits, ready, blocked, error, update, recoverRaw, reset };
}
