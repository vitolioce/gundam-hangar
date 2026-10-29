import { z } from "zod";
import { cardSchema, catalogSchema, GAME, type Card } from "./schemas";
import { factionColorsSchema, type FactionColors } from "./factions";
import retiredWikiIds from "../data/retired-wiki-ids.json";

export const MAX_CATALOG_BYTES = 20_000_000;
export const catalogEditsSchema = z.object({
  schemaVersion: z.literal(1),
  game: z.literal(GAME),
  cards: z.array(cardSchema).max(2000),
  hiddenIds: z.array(z.string().min(1).max(160)).max(2000),
  factionColors: factionColorsSchema.default({}),
}).strict().superRefine((value, ctx) => {
  if (new Set(value.cards.map(c => c.id)).size !== value.cards.length || new Set(value.hiddenIds).size !== value.hiddenIds.length)
    ctx.addIssue({ code: "custom", message: "ID duplicati nel catalogo locale." });
});
export type CatalogEdits = z.infer<typeof catalogEditsSchema>;
export const emptyCatalogEdits = (): CatalogEdits => ({ schemaVersion: 1, game: GAME, cards: [], hiddenIds: [], factionColors: {} });

export function saveFactionColors(edits: CatalogEdits, colors: FactionColors): CatalogEdits {
  return catalogEditsSchema.parse({ ...edits, factionColors: factionColorsSchema.parse(colors) });
}

export function editableCatalog(base: Card[], edits: CatalogEdits): Card[] {
  const map = new Map(base.map(card => [card.id, card]));
  for (const card of edits.cards) {
    const original = map.get(card.id);
    // Keep old backups intact, but do not reintroduce retired wiki profiles or
    // let their saved copies shadow the authoritative Bandai base cards.
    if (card.source.kind === "community-wiki" &&
      (retiredWikiIds.includes(card.id) || original?.source.kind === "official")) continue;
    if (original && original.kind !== card.kind) throw new Error(`Il tipo della carta ${card.id} non può cambiare.`);
    map.set(card.id, { ...card, ...(card.images === undefined && original?.images ? {images:original.images} : {}), locallyEdited: true });
  }
  return [...map.values()];
}
export function visibleCatalog(base: Card[], edits: CatalogEdits): Card[] {
  return editableCatalog(base, edits).filter(card => !edits.hiddenIds.includes(card.id));
}
export function saveCardEdit(base: Card[], edits: CatalogEdits, value: unknown): CatalogEdits {
  const card = cardSchema.parse(value);
  const existing = editableCatalog(base, edits).find(item => item.id === card.id);
  if (existing && existing.kind !== card.kind) throw new Error("Il tipo di una carta esistente non può cambiare: crea una nuova scheda.");
  return catalogEditsSchema.parse({ ...edits, cards: [...edits.cards.filter(item => item.id !== card.id), { ...card, locallyEdited: true }] });
}
export function setCardHidden(edits: CatalogEdits, id: string, hidden: boolean): CatalogEdits {
  return catalogEditsSchema.parse({ ...edits, hiddenIds: [...edits.hiddenIds.filter(item => item !== id), ...(hidden ? [id] : [])] });
}
export function restoreCardEdit(edits: CatalogEdits, id: string): CatalogEdits {
  return catalogEditsSchema.parse({ ...edits, cards: edits.cards.filter(card => card.id !== id), hiddenIds: edits.hiddenIds.filter(item => item !== id) });
}
export function parseCatalogImport(text: string) {
  if (new TextEncoder().encode(text).length > MAX_CATALOG_BYTES) throw new Error("Catalogo troppo grande: massimo 20 MB.");
  try { return catalogSchema.parse(JSON.parse(text)); }
  catch { throw new Error("Catalogo JSON non valido. Servono schemaVersion: 1, game: gundam-assemble e un array cards con ID unici e fonti valide."); }
}
export function parseEditorFile(text: string): { kind: "backup"; edits: CatalogEdits } | { kind: "catalog"; cards: Card[] } {
  if (new TextEncoder().encode(text).length > MAX_CATALOG_BYTES) throw new Error("File troppo grande: massimo 20 MB.");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("Il file non contiene JSON valido."); }
  if (value && typeof value === "object" && "hiddenIds" in value) {
    const result = catalogEditsSchema.safeParse(value);
    if (!result.success) throw new Error("Backup del catalogo non valido.");
    return { kind: "backup", edits: result.data };
  }
  return { kind: "catalog", cards: parseCatalogImport(text).cards };
}
export function mergeCatalogImport(base: Card[], edits: CatalogEdits, incoming: Card[]): CatalogEdits {
  // Validate every record before a single storage write. Omitted cards stay intact.
  const catalog = catalogSchema.parse({ schemaVersion: 1, game: GAME, cards: incoming });
  return catalog.cards.reduce((next, card) => saveCardEdit(base, next, card), edits);
}
export function exportCatalog(cards: Card[]) {
  return catalogSchema.parse({ schemaVersion: 1, game: GAME, cards });
}
export function createCardDraft(kind: Card["kind"]): Card {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const common = { id: `local-${kind}-${crypto.randomUUID()}`, name: "", code: null, series: null, faction: null, set: null, traits: [], text: null,
    source: { title: "", url: "", checkedAt: date, kind: "personal" as const, verifiedAgainstOfficial: false }, isDemo: false, metadata: {}, sections: [], dataWarnings: [], images: [] };
  return kind === "unit" ? { ...common, kind, stats: {} } : { ...common, kind, timing: null };
}
