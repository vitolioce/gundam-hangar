import unitData from "../data/units.json";
import tacticsData from "../data/tactics.json";
import { catalogSchema, type Card } from "./schemas";
import { factionKey } from "./factions";
import { affiliationOptions, cardFilterAffiliations } from "./card-affiliations";

const units = catalogSchema.parse(unitData).cards;
const tactics = catalogSchema.parse(tacticsData).cards;
if (units.some((card) => card.kind !== "unit"))
  throw new Error("units.json contains cards of the wrong type.");
if (tactics.some((card) => card.kind !== "tactics"))
  throw new Error("tactics.json contains cards of the wrong type.");
const sourceCards = [...units, ...tactics];
export const cards = catalogSchema.parse({
  schemaVersion: 1,
  game: "gundam-assemble",
  cards: sourceCards,
}).cards;

export interface CardFilters {
  query: string;
  series: string;
  faction: string;
  set: string;
  hiddenSets?: string[];
  hp: string;
  vp: string;
  timeline: string;
  tacticsType?: string;
}
export const emptyFilters: CardFilters = {
  query: "",
  series: "",
  faction: "",
  set: "",
  hp: "",
  vp: "",
  timeline: "",
  tacticsType: "",
};
export const DEMO_SET = "DEMO";
export const MISSING_STAT = "__missing__";
export const unitStatFields = ["HP", "VP", "Timeline"] as const;
export type UnitStatField = typeof unitStatFields[number];
export const unitStatFilters = { HP: "hp", VP: "vp", Timeline: "timeline" } as const;

export function unitStatValue(card: Card, field: UnitStatField): string | number | null {
  const value = card.kind === "unit" ? card.stats[field] : null;
  return value === undefined || value === null || (typeof value === "string" && !value.trim()) ? null : value;
}
export function statFilterValue(value: string | number | null): string {
  if (value === null) return MISSING_STAT;
  const text = String(value).trim();
  if (!text) return MISSING_STAT;
  // Match numeric values such as "07" and 7 without changing their displayed source text.
  const number = Number(text);
  return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) && Number.isFinite(number) ? String(number) : text;
}
export function statFilterOptions(catalog: Card[], field: UnitStatField): string[] {
  return [...new Set(catalog.filter(card => card.kind === "unit").map(card => statFilterValue(unitStatValue(card,field))))]
    .sort((a,b) => a === b ? 0 : a === MISSING_STAT ? 1 : b === MISSING_STAT ? -1 : a.localeCompare(b,"en",{ numeric: true }));
}
const isDemoSet = (card: Card) => card.isDemo === true || card.set?.trim().toUpperCase() === DEMO_SET;
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en");
export function tacticsTypeOptions(catalog: Card[]): string[] {
  const types = new Map<string, string>();
  for (const card of catalog) {
    const value = card.kind === "tactics" ? card.metadata?.Type?.trim() : null;
    if (value) {
      const key = normalize(value);
      if (!types.has(key)) types.set(key, value.charAt(0).toUpperCase() + value.slice(1));
    }
  }
  return [...types.values()].sort();
}
export function filterCards(catalog: Card[], filters: CardFilters, context: Card[] = catalog, additionalSearchText?: (card: Card) => string): Card[] {
  const query = normalize(filters.query.trim());
  const hiddenSets = new Set(filters.hiddenSets);
  return catalog
    .filter(
      (card) =>
        (!query ||
          normalize(
            [
              card.name,
              card.code,
              card.text,
              additionalSearchText?.(card),
              card.faction,
              ...card.traits,
              ...Object.values(card.metadata ?? {}),
              ...(card.sections ?? []).flatMap((section) => [
                section.name,
                section.text,
              ]),
            ]
              .filter(Boolean)
              .join(" "),
          ).includes(query)) &&
        (!filters.series || card.series === filters.series) &&
        (!filters.faction || cardFilterAffiliations(card, context).some(({name}) => factionKey(name) === factionKey(filters.faction))) &&
        (!filters.set || (filters.set === DEMO_SET ? isDemoSet(card) : card.set === filters.set)) &&
        !(card.set && hiddenSets.has(card.set)) &&
        !(hiddenSets.has(DEMO_SET) && isDemoSet(card)) &&
        unitStatFields.every(field => !filters[unitStatFilters[field]] ||
          (card.kind === "unit" && statFilterValue(unitStatValue(card,field)) === filters[unitStatFilters[field]])) &&
        (!filters.tacticsType || normalize(card.metadata?.Type?.trim() ?? "") === normalize(filters.tacticsType.trim())),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
export function filterOptions(
  catalog: Card[],
  field: "series" | "faction" | "set",
  context: Card[] = catalog,
): string[] {
  if (field === "faction") return affiliationOptions(catalog, context);
  if (field === "set") {
    const sets = catalog.map(card => card.set?.trim().toUpperCase() === DEMO_SET ? DEMO_SET : card.set).filter((value): value is string => Boolean(value));
    if (catalog.some(isDemoSet)) sets.push(DEMO_SET);
    return [...new Set(sets)].sort();
  }
  return [
    ...new Set(
      catalog
        .map((card) => card[field])
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort();
}
