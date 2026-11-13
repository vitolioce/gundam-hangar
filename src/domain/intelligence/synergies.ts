import { z } from "zod";
import annotations from "../../data/intelligence/synergies.json";
import { tacticsEligibility } from "../rules";
import type { Build, Card } from "../schemas";
import { printedCatalogRevision, type printedDataSchema } from "./printed";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const reference = z.strictObject({
  code: z.string().min(1),
  sections: z.array(z.string().min(1)),
});
const relationship = z.strictObject({
  id: z.string().min(1),
  category: z.enum(["internal", "team", "tactics"]),
  status: z.enum(["verified", "conditional", "pending"]),
  title: z.string().min(1),
  references: z.array(reference).min(1),
  mechanism: z.string().min(1),
  conditions: z.array(z.string().min(1)).min(1),
  limits: z.string().min(1),
  pages: z.array(z.int().min(1).max(53)).min(1),
  otherAlly: z.literal(true).optional(),
});
const schema = z.strictObject({
  schemaVersion: z.literal(1),
  rulebookVersion: z.literal("1.2"),
  sources: z.array(z.strictObject({ code: z.string(), catalogSha256: hash, imageSha256: hash })),
  relationships: z.array(relationship).min(1),
});

type Relationship = z.infer<typeof relationship>;
export type SynergyCategory = Relationship["category"];

export function validateSynergyData(input: unknown, printed: z.infer<typeof printedDataSchema>) {
  const data = schema.parse(input);
  const sources = new Map(data.sources.map(source => [source.code, source]));
  if (sources.size !== data.sources.length || sources.size !== printed.cards.length) {
    throw new Error("Synergy review coverage must reference each printed card once.");
  }
  for (const card of printed.cards) {
    const source = sources.get(card.code);
    if (source?.catalogSha256 !== card.catalogSha256 || source.imageSha256 !== card.imageSha256) {
      throw new Error(`${card.code}: synergy source revision mismatch.`);
    }
  }
  const ids = new Set<string>();
  for (const item of data.relationships) {
    if (ids.has(item.id)) throw new Error(`${item.id}: duplicate synergy.`);
    ids.add(item.id);
    const codes = new Set(item.references.map(ref => ref.code));
    const tacticsCount = item.references.filter(ref => ref.code.includes("-T")).length;
    const unitCount = codes.size - tacticsCount;
    if (codes.size !== item.references.length || unitCount < 1 ||
      (item.category === "tactics" ? tacticsCount !== 1 : tacticsCount !== 0) ||
      (item.category === "internal" && unitCount !== 1) ||
      (item.category === "team" && unitCount < 2 && !item.otherAlly)) {
      throw new Error(`${item.id}: invalid synergy participants.`);
    }
    for (const ref of item.references) {
      const card = printed.cards.find(entry => entry.code === ref.code);
      if (!card) throw new Error(`${item.id}: unknown card ${ref.code}.`);
      const sections = item.status === "pending"
        ? [...card.sections, ...(card.absentSections ?? [])]
        : card.sections;
      if (new Set(ref.sections).size !== ref.sections.length ||
        ref.sections.some(name => sections.filter(section => section.name === name).length !== 1)) {
        throw new Error(`${item.id}: unknown or ambiguous section on ${ref.code}.`);
      }
    }
  }
  return data;
}

const data = schema.parse(annotations);
const sources = new Map(data.sources.map(source => [source.code, source]));
export const synergyCoverage = {
  units: data.sources.filter(source => source.code.includes("-U")).length,
  tactics: data.sources.filter(source => source.code.includes("-T")).length,
  validated: data.relationships.filter(item => item.status !== "pending").length,
  pending: data.relationships.filter(item => item.status === "pending").length,
  tacticsWithSynergies: new Set(data.relationships.flatMap(item =>
    item.status === "pending" ? [] : item.references.filter(ref => ref.code.includes("-T")).map(ref => ref.code),
  )).size,
} as const;

export async function verifiedSynergyCatalog(catalog: readonly Card[]) {
  const matches = await Promise.all(catalog.map(async card => {
    if (!card.code || card.source.kind !== "official" || !card.source.verifiedAgainstOfficial ||
      card.locallyEdited || card.isDemo) return undefined;
    const source = sources.get(card.code);
    return source && await printedCatalogRevision(card) === source.catalogSha256 ? card : undefined;
  }));
  return matches.filter(card => card !== undefined);
}

export type ConditionState = "unknown" | "met" | "unmet";
type DeckState = "in-deck" | "candidate";

interface TacticsMatch {
  card: Card;
  allowed: boolean;
  reason: string;
  deckState: DeckState;
  deckSelected: boolean;
}

export interface SynergyMatch {
  relationship: Relationship;
  evidence: { card: Card; sections: string[] }[];
  partners: Card[];
  tactic?: TacticsMatch;
}

export function assessApplicability(match: SynergyMatch, conditions: readonly ConditionState[]) {
  if (match.relationship.status === "pending") return "unverified";
  if (match.tactic && (!match.tactic.allowed ||
    (match.tactic.deckSelected && match.tactic.deckState !== "in-deck"))) return "blocked";
  if (conditions.includes("unmet")) return "blocked";
  const required = match.relationship.conditions.length + Number(Boolean(match.tactic));
  return conditions.length === required && conditions.every(condition => condition === "met") ? "declared" : "unknown";
}

export function findSynergies({
  catalog, verified, squad, unit, deck,
}: {
  catalog: Card[];
  verified: readonly Card[];
  squad?: Build;
  unit?: Card;
  deck?: Build;
}): { matches: SynergyMatch[]; skipped: string[] } {
  const entries = squad?.kind === "squad" ? squad.entries : unit ? [{ cardId: unit.id, quantity: 1 }] : [];
  const linked = squad && deck?.kind === "deck" && deck.squadId === squad.id ? deck : undefined;
  const unitIds = new Set(entries.filter(entry => entry.quantity > 0).map(entry => entry.cardId));
  const units = verified.filter(card => card.kind === "unit" && unitIds.has(card.id));
  const official = new Map(verified.map(card => [card.code, card]));
  const selected = new Set(units.map(card => card.code));
  const skipped = [...unitIds].filter(id => !units.some(card => card.id === id))
    .map(id => catalog.find(card => card.id === id)?.name ?? id);
  const matches: SynergyMatch[] = [];
  for (const item of data.relationships) {
    if (item.category === "team" && !squad) continue;
    const evidence = item.references.flatMap(ref => {
      const card = official.get(ref.code);
      return card && (card.kind === "tactics" || selected.has(ref.code))
        ? [{ card, sections: ref.sections }]
        : [];
    });
    if (evidence.length !== item.references.length) continue;
    const partners = item.otherAlly ? units.filter(card => !evidence.some(ref => ref.card.id === card.id)) : [];
    if (item.otherAlly && !partners.length) continue;

    const card = evidence.find(ref => ref.card.kind === "tactics")?.card;
    if (!card) {
      matches.push({ relationship: item, evidence, partners });
      continue;
    }
    const eligibility = tacticsEligibility(card, { entries, scenario: squad?.scenario }, catalog);
    const inDeck = linked?.entries.some(entry => entry.cardId === card.id && entry.quantity > 0);
    if (!eligibility.allowed && !inDeck) continue;
    matches.push({
      relationship: item, evidence, partners,
      tactic: {
        card, ...eligibility, deckSelected: Boolean(linked),
        deckState: inDeck ? "in-deck" : "candidate",
      },
    });
  }
  return { matches, skipped };
}
