import type { Card } from "./schemas";
import { factionKey, splitFactions } from "./factions";

export const signatureTitle = (card: Card) =>
  card.metadata?.["Signature Tag"]?.trim() || null;

export const isGenericTactic = (card: Card) =>
  card.kind === "tactics" &&
  !splitFactions(card.faction).length &&
  !signatureTitle(card);

export interface CardAffiliation {
  name: string;
  kind: "faction" | "signature" | "trait" | "generic";
}

// Badges describe only the card's own recorded requirements.
export function cardAffiliations(card: Card): CardAffiliation[] {
  if (isGenericTactic(card)) return [{ name: "Generic", kind: "generic" }];
  const signature = signatureTitle(card);
  const factions = splitFactions(card.faction);
  const values: CardAffiliation[] = factions.map((name) => ({
    name,
    kind: "faction",
  }));
  if (signature) values.push({ name: signature, kind: "signature" });
  if (card.kind === "unit") {
    for (const trait of card.traits) {
      const name = trait.trim();
      if (name) values.push({ name, kind: "trait" });
    }
  }
  const unique = new Map<string, CardAffiliation>();
  for (const value of values)
    if (!unique.has(factionKey(value.name)))
      unique.set(factionKey(value.name), value);
  return [...unique.values()];
}

// Unit factions are search associations, never additional printed card requirements.
export function cardFilterAffiliations(
  card: Card,
  catalog: Card[] = [],
): CardAffiliation[] {
  const values = cardAffiliations(card);
  const signature = signatureTitle(card);
  if (card.kind === "tactics" && signature) {
    for (const unit of catalog) {
      if (
        unit.kind !== "unit" ||
        factionKey(signatureTitle(unit) ?? "") !== factionKey(signature)
      )
        continue;
      for (const name of splitFactions(unit.faction)) {
        if (
          !values.some((value) => factionKey(value.name) === factionKey(name))
        )
          values.push({ name, kind: "faction" });
      }
    }
  }
  return values;
}

export function affiliationOptions(
  cards: Card[],
  catalog: Card[] = cards,
): string[] {
  const names = new Map<string, string>();
  for (const card of cards)
    for (const { name } of cardFilterAffiliations(card, catalog))
      if (!names.has(factionKey(name))) names.set(factionKey(name), name);
  return [...names.values()].sort((a, b) => a.localeCompare(b, "en"));
}
