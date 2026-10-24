import unitData from "../data/units.json";
import tacticsData from "../data/tactics.json";
import { catalogSchema, type Card } from "./schemas";

const units = catalogSchema.parse(unitData).cards;
const tactics = catalogSchema.parse(tacticsData).cards;
if (units.some((card) => card.kind !== "unit"))
  throw new Error("units.json contiene carte di tipo errato.");
if (tactics.some((card) => card.kind !== "tactics"))
  throw new Error("tactics.json contiene carte di tipo errato.");
export const cards = catalogSchema.parse({
  schemaVersion: 1,
  game: "gundam-assemble",
  cards: [...units, ...tactics],
}).cards;

export interface CardFilters {
  query: string;
  series: string;
  faction: string;
  set: string;
}
export const emptyFilters: CardFilters = {
  query: "",
  series: "",
  faction: "",
  set: "",
};
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("it");
export function filterCards(catalog: Card[], filters: CardFilters): Card[] {
  const query = normalize(filters.query.trim());
  return catalog
    .filter(
      (card) =>
        (!query ||
          normalize(
            [card.name, card.code, card.text, ...card.traits]
              .filter(Boolean)
              .join(" "),
          ).includes(query)) &&
        (!filters.series || card.series === filters.series) &&
        (!filters.faction || card.faction === filters.faction) &&
        (!filters.set || card.set === filters.set),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}
export function filterOptions(
  catalog: Card[],
  field: "series" | "faction" | "set",
): string[] {
  return [
    ...new Set(
      catalog
        .map((card) => card[field])
        .filter((value): value is string => Boolean(value)),
    ),
  ].sort();
}
