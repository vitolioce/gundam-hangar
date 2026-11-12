import { describe, expect, it } from "vitest";
import { cards } from "../src/domain/catalog";
import { createBuild } from "../src/domain/builds";
import { squadExportData, squadExportFilename, squadExportText } from "../src/domain/squad-export";
import type { Build, Card, UnitCard } from "../src/domain/schemas";

const card = (code: string) => cards.find(item => item.code === code)!;
const copy = (item: Card, quantity = 1) => ({ cardId: item.id, quantity });
const legendary = card("ST01-U01");
const signature = card("ST01-T01");
const squad: Build = {
  ...createBuild("squad"),
  name: "Test team",
  entries: [copy(legendary), copy(card("ST01-U04")), copy(card("ST01-U05"))],
};
const deck: Build = {
  ...createBuild("deck"),
  name: "Selected deck",
  squadId: squad.id,
  entries: [copy(signature), ...cards.filter(item => item.kind === "tactics" &&
    !item.metadata?.["Signature Tag"] && !item.traits.length).slice(0, 8).map(item => copy(item))],
};

describe("squad export formatting", () => {
  it("exports the selected complete composition with identities and Signature", () => {
    const data = squadExportData(squad, deck, cards);
    const text = squadExportText(data);
    expect(data.composition).toBe("3 / 3 units · 9 / 9 Tactics cards · 2 phases");
    expect(text).toContain("TACTICS CARDS — Selected deck");
    expect(text).toContain("ST01-T01 · Attack · Signature: Legendary Hero");
    expect(data.units[0].image?.src).toMatch(/st01-u01\.webp$/);
    expect(data.tactics.every(row => !row.image)).toBe(true);
    expect(text).not.toContain("Level ");
  });

  it("preserves draft names, quantities and unavailable references without filling gaps", () => {
    const draft = { ...squad, name: "Équipe / 夜 #1", entries: [copy(legendary, 2)] };
    const draftDeck = { ...deck, entries: [copy(signature, 2), { cardId: "retired-card", quantity: 1 }] };
    const before = structuredClone([draft, draftDeck]);
    const output = squadExportText(squadExportData(draft, draftDeck, cards));
    expect(output).toContain("Squad: Équipe / 夜 #1");
    expect(output).toContain("2 / 3 units · 3 / 9 Tactics cards");
    expect(output).toContain(`- 2x ${legendary.name}`);
    expect(output).toContain(`- 2x ${signature.name}`);
    expect(output).toContain("- 1x Card unavailable — retired-card");
    expect([draft, draftDeck]).toEqual(before);
  });

  it("uses a personal card's recorded level and tolerates no unit artwork or linked deck", () => {
    const custom: UnitCard = {
      ...(legendary as UnitCard), id: "local", name: "Custom unit", images: [], stats: { Level: 0 },
    };
    const data = squadExportData({ ...squad, entries: [copy(custom)] }, undefined, [custom]);
    expect(data.units[0]).toMatchObject({ details: "ST01-U01 · Level 0", image: undefined });
    expect(squadExportText(data)).toContain("No linked Tactics deck.");
  });

  it("generates safe, bounded filenames even for filesystem punctuation and non-Latin names", () => {
    const date = new Date(2026, 10, 12);
    expect(squadExportFilename("  Équipe / 夜 #1*?. ", date)).toBe("equipe-1-20261112.png");
    expect(squadExportFilename("夜 / !!!", new Date(2026, 0, 3))).toBe("squad-20260103.png");
    expect(squadExportFilename("x".repeat(100), date).length).toBeLessThan(100);
  });
});
