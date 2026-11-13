import { beforeAll, describe, expect, it } from "vitest";
import annotations from "../src/data/intelligence/synergies.json";
import printed from "../src/data/intelligence/printed.json";
import { cards } from "../src/domain/catalog";
import { createBuild } from "../src/domain/builds";
import type { Build, Card } from "../src/domain/schemas";
import { printedDataSchema } from "../src/domain/intelligence/printed";
import {
  assessApplicability, findSynergies, synergyCoverage, validateSynergyData, verifiedSynergyCatalog,
} from "../src/domain/intelligence/synergies";

const card = (code: string) => cards.find(item => item.code === code)!;
const entries = (...members: Card[]) => members.map(item => ({ cardId: item.id, quantity: 1 }));
function squad(...members: Card[]): Build {
  return { ...createBuild("squad"), entries: entries(...members) };
}
function deckFor(squadId: string, ...tactics: Card[]): Build {
  return { ...createBuild("deck"), squadId, entries: entries(...tactics) };
}
let verified: Card[];
beforeAll(async () => { verified = await verifiedSynergyCatalog(cards); });

describe("synergy analysis", () => {
  it("recognizes an internal attack chain without requiring a saved squad", () => {
    const { matches } = findSynergies({ catalog: cards, verified, unit: card("ST01-U04") });
    const dash = matches.find(match => match.relationship.id === "zaku-dash")!;
    expect(dash.evidence[0].sections).toEqual(["Zaku Bazooka", "Three-Times Faster", "Char Kick"]);
    expect(dash.relationship.status).toBe("conditional");
    expect(assessApplicability(dash, [])).toBe("unknown");
    expect(assessApplicability(dash, ["met", "unmet"])).toBe("blocked");
    expect(assessApplicability(dash, ["met", "met"])).toBe("declared");
  });

  it("requires both participants for a resource transfer and a distinct ally for support", () => {
    const toro = card("EX01-U02");
    const delta = card("EX01-U03");
    const { matches } = findSynergies({ catalog: cards, verified, squad: squad(toro, delta) });
    expect(matches.find(match => match.relationship.id === "team-torohachi-delta")?.evidence.map(ref => ref.card.code))
      .toEqual(["EX01-U02", "EX01-U03"]);
    const solo = findSynergies({ catalog: cards, verified, squad: squad(toro) });
    expect(solo.matches.some(match => match.relationship.category === "team")).toBe(false);
    const elite = card("PA01-U01");
    const support = findSynergies({ catalog: cards, verified, squad: squad(elite, delta) });
    expect(support.matches.find(match => match.relationship.id === "team-elite-support")?.partners).toEqual([delta]);
  });

  it("uses Builder eligibility and keeps it distinct from play conditions and deck membership", () => {
    const aerial = card("EX02-U01");
    const elite = card("PA01-U01");
    const sayla = card("PA01-T05");
    const linkedStrike = card("EX02-T08");
    const current = squad(aerial, elite);
    const deck = deckFor(current.id, sayla);
    const single = findSynergies({ catalog: cards, verified, unit: aerial });
    expect(single.matches.some(match => match.tactic?.card.id === sayla.id)).toBe(false);
    const result = findSynergies({ catalog: cards, verified, squad: current, deck });
    const inDeck = result.matches.find(match => match.tactic?.card.id === sayla.id)!;
    const candidate = result.matches.find(match => match.tactic?.card.id === linkedStrike.id)!;
    expect(inDeck.tactic).toMatchObject({ allowed: true, deckState: "in-deck" });
    expect(candidate.tactic).toMatchObject({ allowed: true, deckState: "candidate" });
    expect(assessApplicability(inDeck, ["met", "met"])).toBe("unknown");
    expect(assessApplicability(inDeck, ["met", "met", "met"])).toBe("declared");
    expect(assessApplicability(candidate, ["met", "met", "met"])).toBe("blocked");
    const unrelated = findSynergies({ catalog: cards, verified, squad: current, deck: { ...deck, squadId: "other" } });
    expect(unrelated.matches.find(match => match.tactic?.card.id === sayla.id)?.tactic?.deckState).toBe("candidate");
    const staleSquad = { ...current, entries: entries(aerial) };
    const stale = findSynergies({ catalog: cards, verified, squad: staleSquad, deck }).matches
      .find(match => match.tactic?.card.id === sayla.id)!;
    expect(stale.tactic).toMatchObject({ allowed: false, deckState: "in-deck" });
    expect(assessApplicability(stale, ["met", "met", "met"])).toBe("blocked");
  });

  it("does not generate combinations from shared Traits", () => {
    const { matches } = findSynergies({ catalog: cards, verified, squad: squad(card("EX02-U02"), card("EX02-U03")) });
    expect(matches.some(match => match.relationship.category === "team")).toBe(false);
  });

  it("preserves legacy squad entries and excludes edited, custom and missing evidence", async () => {
    const zaku = card("ST01-U04");
    const aerial = card("EX02-U01");
    const revised = { ...zaku, name: "Changed revision" };
    const edited = { ...aerial, locallyEdited: true };
    const custom: Card = { ...zaku, id: "custom-unit", source: { ...zaku.source, kind: "personal" } };
    const catalog = [...cards.filter(item => item.id !== zaku.id && item.id !== aerial.id), revised, edited, custom];
    const pinned = await verifiedSynergyCatalog(catalog);
    const saved = squad(revised, edited, custom);
    saved.entries.push({ cardId: "missing", quantity: 1 });
    const original = structuredClone(saved);
    const result = findSynergies({ catalog, verified: pinned, squad: saved });
    expect(result.matches).toEqual([]);
    expect(result.skipped).toEqual([revised.name, edited.name, custom.name, "missing"]);
    expect(saved).toEqual(original);
  });

  it("keeps disputed evidence unverified regardless of declared conditions", () => {
    const result = findSynergies({ catalog: cards, verified, unit: card("PA01-U03") });
    const pending = result.matches.find(match => match.relationship.id === "pending-guntank")!;
    expect(assessApplicability(pending, ["met"])).toBe("unverified");
  });

  it("validates reviewed coverage, references and hashes", () => {
    const source = printedDataSchema.parse(printed);
    expect(validateSynergyData(annotations, source).sources).toHaveLength(111);
    expect(synergyCoverage).toMatchObject({ units: 30, tactics: 81, validated: 64, pending: 2, tacticsWithSynergies: 37 });
    const unknownSection = structuredClone(annotations);
    unknownSection.relationships[0].references[0].sections[0] = "Unknown attack";
    expect(() => validateSynergyData(unknownSection, source)).toThrow(/unknown or ambiguous section/);
    const stale = structuredClone(annotations);
    stale.sources[0].catalogSha256 = "0".repeat(64);
    expect(() => validateSynergyData(stale, source)).toThrow(/revision mismatch/);
    const conflict = structuredClone(annotations);
    conflict.relationships.find(item => item.id === "pending-guncannon")!.status = "verified";
    expect(() => validateSynergyData(conflict, source)).toThrow(/unknown or ambiguous section/);
  });
});
