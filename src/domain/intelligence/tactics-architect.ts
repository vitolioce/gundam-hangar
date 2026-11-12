import printedJson from "../../data/intelligence/printed.json";
import { totalCards } from "../builds";
import { additionIssue, cardIdentity, requiredDeckSize, signatureTitle, tacticsEligibility, validateBuild } from "../rules";
import type { Build, Card, TacticsCard } from "../schemas";
import { printedDataSchema } from "./printed";
import { findSynergies, type SynergyMatch } from "./synergies";

const printed = new Map(printedDataSchema.parse(printedJson).cards.map(card => [card.code, card]));
type Category = "Attack" | "Command" | "Response" | "Unknown";

function category(card: TacticsCard): Category {
  const value = card.metadata?.Type?.trim().toLowerCase();
  return value === "attack" ? "Attack" : value === "command" ? "Command" : value === "response" ? "Response" : "Unknown";
}

export function analyzeTacticsDeck(squad: Build, deck: Build, catalog: Card[], verified: readonly Card[]) {
  const builds = [squad, deck];
  const verifiedIds = new Set(verified.map(card => card.id));
  const { matches } = findSynergies({ squad, deck, catalog, verified });
  const synergies = new Map<string, SynergyMatch[]>();
  for (const match of matches) {
    if (!match.tactic || match.relationship.status === "pending") continue;
    const id = match.tactic.card.id;
    synergies.set(id, [...(synergies.get(id) ?? []), match]);
  }
  const entries = new Map(deck.entries.map(entry => [entry.cardId, entry.quantity]));
  const cards = catalog.flatMap(card => {
    if (card.kind !== "tactics") return [];
    const source = verifiedIds.has(card.id) && card.code ? printed.get(card.code)?.sections[0] : undefined;
    return [{
      card, category: category(card), quantity: entries.get(card.id) ?? 0,
      signature: signatureTitle(card), eligibility: tacticsEligibility(card, squad, catalog),
      synergies: synergies.get(card.id) ?? [], verified: Boolean(source),
      timeline: source && source.kind !== "ability" ? source.timelineCost : undefined,
      energy: source?.energyCost,
    }];
  });
  const selected = cards.filter(row => row.quantity > 0);
  const total = totalCards(deck);
  const known = selected.reduce((sum, row) => sum + row.quantity, 0);
  const drawGroups = new Map<string, { key: string; card: TacticsCard; copies: number }>();
  for (const row of selected) {
    const key = cardIdentity(row.card);
    const group = drawGroups.get(key);
    const copies = (group?.copies ?? 0) + row.quantity;
    drawGroups.set(key, { key, card: row.verified ? row.card : group?.card ?? row.card, copies });
  }
  const issues = validateBuild(deck, catalog, builds);
  return {
    total, required: requiredDeckSize(squad), unresolved: total - known, issues, cards, selected,
    legal: !issues.some(issue => issue.severity === "error"),
    drawGroups: [...drawGroups.values()].sort((left, right) => left.card.name.localeCompare(right.card.name)),
  };
}

export type DeckAnalysis = ReturnType<typeof analyzeTacticsDeck>;
export type TacticsRow = DeckAnalysis["cards"][number];

export interface DeckProposal {
  key: string;
  add: TacticsRow;
  remove?: { id: string; name: string };
  preview: Build;
  gained: SynergyMatch[];
  lost: SynergyMatch[];
  legal: boolean;
}

export function proposeDeckChanges(squad: Build, deck: Build, catalog: Card[], analysis: DeckAnalysis): DeckProposal[] {
  if (analysis.total > analysis.required) return [];
  const alternatives: DeckProposal[] = [];
  const removals = analysis.total === analysis.required ? deck.entries : [undefined];
  for (const add of analysis.cards) {
    if (!add.verified || !add.eligibility.allowed || add.quantity || !add.synergies.length) continue;
    let best: DeckProposal | undefined;
    for (const removal of removals) {
      const removed = analysis.cards.find(row => row.card.id === removal?.cardId);
      const entries = deck.entries.flatMap(entry => entry.cardId !== removal?.cardId ? [entry] :
        entry.quantity === 1 ? [] : [{ ...entry, quantity: entry.quantity - 1 }]);
      if (additionIssue({ ...deck, entries }, add.card, catalog, [squad])) continue;
      const preview = { ...deck, entries: [...entries, { cardId: add.card.id, quantity: 1 }] };
      const errors = validateBuild(preview, catalog, [squad]).filter(issue => issue.severity === "error");
      if (errors.length && (removal || errors.some(issue => issue.code !== "composition-size"))) continue;
      const lost = removal?.quantity === 1 ? removed?.synergies ?? [] : [];
      const candidate = {
        key: `${add.card.id}:${removal?.cardId ?? ""}`, add,
        remove: removal ? { id: removal.cardId, name: removed?.card.name ?? removal.cardId } : undefined,
        preview, gained: add.synergies, lost, legal: errors.length === 0,
      };
      if (!best || candidate.lost.length < best.lost.length ||
        (candidate.lost.length === best.lost.length && candidate.key < best.key)) best = candidate;
    }
    if (best) alternatives.push(best);
  }
  return alternatives.sort((a, b) =>
    b.gained.length - a.gained.length || a.lost.length - b.lost.length || a.add.card.name.localeCompare(b.add.card.name),
  );
}
