import { catalogSchema, GAME, type Card } from "./schemas";
import { factionColorsSchema } from "./factions";
import defaultColors from "../data/faction-colors.json";
import { visibleCatalog, type CatalogEdits } from "./catalog-editor";

export const siteUpdateSchema = catalogSchema.safeExtend({
  factionColors: factionColorsSchema,
}).superRefine((catalog, ctx) => {
  const codes = new Set<string>();
  for (const [index, card] of catalog.cards.entries()) {
    const code = card.code?.trim().toUpperCase();
    if (code && codes.has(code)) ctx.addIssue({code:"custom",path:["cards",index,"code"],message:"Codice carta duplicato nell’aggiornamento del sito."});
    if (code) codes.add(code);
  }
});

export function makeSiteUpdate(base: Card[], edits: CatalogEdits) {
  return siteUpdateSchema.parse({
    schemaVersion:1, game:GAME,
    cards:visibleCatalog(base,edits).map(card => {
      const published = {...card};
      delete published.locallyEdited;
      return published;
    }),
    factionColors:{...defaultColors,...edits.factionColors},
  });
}
