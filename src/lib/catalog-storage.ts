import { catalogEditsSchema, emptyCatalogEdits, type CatalogEdits } from "../domain/catalog-editor";
import type { StoragePort } from "./storage";
export const CATALOG_STORAGE_KEY = "hangar.catalog.v1";
export function loadCatalogEdits(storage: StoragePort): CatalogEdits {
  const raw = storage.getItem(CATALOG_STORAGE_KEY);
  return raw === null ? emptyCatalogEdits() : catalogEditsSchema.parse(JSON.parse(raw));
}
export function saveCatalogEdits(storage: StoragePort, value: CatalogEdits): void {
  storage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(catalogEditsSchema.parse(value)));
}
