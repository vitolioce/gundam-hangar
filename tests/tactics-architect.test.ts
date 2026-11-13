import { beforeAll, describe, expect, it } from "vitest";
import { cards } from "../src/domain/catalog";
import { createBuild, makeArchive, parseArchive } from "../src/domain/builds";
import { drawProbabilitySeries, probabilityRatio } from "../src/domain/intelligence/draw-probability";
import { verifiedSynergyCatalog } from "../src/domain/intelligence/synergies";
import { analyzeTacticsDeck, proposeDeckChanges } from "../src/domain/intelligence/tactics-architect";
import { tacticsEligibility, validateBuild } from "../src/domain/rules";
import type { Build, Card } from "../src/domain/schemas";

const card = (code: string) => cards.find(item => item.code === code)!;
const entry = (item: Card, quantity = 1) => ({ cardId: item.id, quantity });
const squad: Build = { ...createBuild("squad"), entries: ["ST01-U04", "ST01-U05", "PA01-U01"].map(code => entry(card(code))) };
const crimson = card("ST01-T10");
const eligible = cards.filter(item => item.kind === "tactics" &&
  item.id !== crimson.id && tacticsEligibility(item, squad, cards).allowed);
function linkedDeck(members: Card[]): Build {
  return { ...createBuild("deck"), squadId: squad.id, entries: members.map(item => entry(item)) };
}
let verified: Card[];
beforeAll(async () => { verified = await verifiedSynergyCatalog(cards); });

describe("tactics deck review", () => {
  it("reads linked builds from an archive and counts only eligible Signature cards as eligible", () => {
    const deck = linkedDeck([crimson, ...eligible.slice(0, 8)]);
    const [restoredSquad, restoredDeck] = parseArchive(JSON.stringify(makeArchive([squad, deck]))).builds;
    const result = analyzeTacticsDeck(restoredSquad, restoredDeck, cards, verified);
    expect(result).toMatchObject({ total: 9, required: 9, legal: true, unresolved: 0 });
    expect(result.cards).toHaveLength(81);
    expect(result.selected.find(row => row.card.id === crimson.id)).toMatchObject({
      eligibility: { allowed: true }, signature: "Fast Encounter", category: "Command", timeline: "absent",
    });
    const forbidden = card("EX02-T03");
    const invalid = analyzeTacticsDeck(squad, linkedDeck([forbidden]), cards, verified);
    expect(invalid).toMatchObject({ total: 1, legal: false });
    expect(invalid.selected[0].eligibility).toMatchObject({ allowed: false });
    expect(invalid.issues.map(issue => issue.code)).toContain("eligibility");
  });

  it("flags duplicates and groups archived copies by card number for draws", () => {
    const duplicate = { ...crimson, id: "local-copy", name: "Alternate name" };
    const deck = { ...linkedDeck([]), entries: [entry(crimson, 2), entry(duplicate), { cardId: "missing", quantity: 1 }] };
    const result = analyzeTacticsDeck(squad, deck, [...cards, duplicate], verified);
    expect(result).toMatchObject({ total: 4, legal: false, unresolved: 1 });
    expect(result.issues.map(issue => issue.code)).toContain("duplicate");
    expect(result.drawGroups).toEqual([expect.objectContaining({ copies: 3 })]);
  });

  it("offers unique swaps with documented gains and revalidates every preview without changing the original", () => {
    const deck = linkedDeck(eligible.slice(0, 9));
    const before = structuredClone(deck);
    const proposals = proposeDeckChanges(squad, deck, cards, analyzeTacticsDeck(squad, deck, cards, verified));
    expect(proposals.find(item => item.add.card.id === crimson.id)?.gained[0].relationship.id).toBe("tactics-zaku");
    expect(new Set(proposals.map(item => item.key)).size).toBe(proposals.length);
    for (const item of proposals) {
      expect(item.legal).toBe(true);
      expect(item.remove).toBeDefined();
      expect(validateBuild(item.preview, cards, [squad]).some(issue => issue.severity === "error")).toBe(false);
      expect(item.preview.entries.filter(entry => entry.cardId === item.add.card.id)).toHaveLength(1);
    }
    expect(deck).toEqual(before);
  });

  it("marks partial additions as preview only until the exact required size is reached", () => {
    const deck = linkedDeck(eligible.slice(0, 3));
    const proposals = proposeDeckChanges(squad, deck, cards, analyzeTacticsDeck(squad, deck, cards, verified));
    expect(proposals.find(item => item.add.card.id === crimson.id)).toMatchObject({ legal: false });
    const near = linkedDeck(eligible.slice(0, 8));
    const final = proposeDeckChanges(squad, near, cards, analyzeTacticsDeck(squad, near, cards, verified));
    expect(final.find(item => item.add.card.id === crimson.id)).toMatchObject({ legal: true });
  });
});

describe("exact Tactics draw probabilities", () => {
  it("separates any from all and none for two distinct cards in nine", () => {
    const single = drawProbabilitySeries(9, [1], 3)[3];
    expect(single).toEqual({ draws: 3, denominator: 84n, any: 28n, all: 28n, none: 56n });
    const pair = drawProbabilitySeries(9, [1, 1], 3)[3];
    expect(pair).toEqual({ draws: 3, denominator: 84n, any: 49n, all: 7n, none: 35n });
  });

  it("handles duplicate copies, large ratios and draw boundaries", () => {
    expect(drawProbabilitySeries(9, [2, 1], 3)[3]).toMatchObject({ any: 64n, all: 13n, none: 20n });
    expect(drawProbabilitySeries(0, [], 10)).toEqual([{ draws: 0, denominator: 1n, any: 0n, all: 1n, none: 1n }]);
    const series = drawProbabilitySeries(9, [2, 1], 30);
    expect(series[0]).toMatchObject({ any: 0n, all: 0n, none: 1n });
    expect(series.at(-1)).toEqual({ draws: 9, denominator: 1n, any: 1n, all: 1n, none: 0n });
    for (const row of series) {
      expect(row.any + row.none).toBe(row.denominator);
      expect(row.all).toBeLessThanOrEqual(row.any);
      expect(probabilityRatio(row.any, row.denominator)).toBeGreaterThanOrEqual(0);
      expect(probabilityRatio(row.any, row.denominator)).toBeLessThanOrEqual(1);
    }
    expect(probabilityRatio(10n ** 400n, 2n * 10n ** 400n)).toBe(0.5);
  });
});
