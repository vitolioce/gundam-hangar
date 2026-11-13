import { beforeAll, describe, expect, it } from "vitest";
import { cards } from "../src/domain/catalog";
import { createBuild } from "../src/domain/builds";
import { validateBuild } from "../src/domain/rules";
import { analyzeSquadWeakness, loadWeaknessProfiles } from "../src/domain/intelligence/squad-weakness";
import { verifiedSynergyCatalog } from "../src/domain/intelligence/synergies";
import type { Build, Card } from "../src/domain/schemas";

const card = (code: string) => cards.find(item => item.code === code)!;
const entry = (code: string, quantity = 1) => ({ cardId: card(code).id, quantity });
const squadWith = (...codes: string[]): Build => ({
  ...createBuild("squad"), entries: codes.map(code => entry(code)),
});
const deckFor = (squad: Build, ...codes: string[]): Build => ({
  ...createBuild("deck"), squadId: squad.id, entries: codes.map(code => entry(code)),
});
let verified: Card[];
let profiles: Awaited<ReturnType<typeof loadWeaknessProfiles>>;
beforeAll(async () => {
  verified = await verifiedSynergyCatalog(cards);
  profiles = await loadWeaknessProfiles(verified);
});

const analyze = (squad: Build, deck?: Build, builds = deck ? [squad, deck] : [squad]) =>
  analyzeSquadWeakness({ squad, deck, builds, catalog: cards, verified, profiles });

describe("squad weakness analysis", () => {
  it("covers the official catalog and distinguishes mixed reach from concentrated reach", async () => {
    expect(profiles).toHaveLength(30);
    expect(verified.filter(item => item.kind === "tactics")).toHaveLength(81);
    const squad = { ...squadWith("EX02-U02"), entries: [entry("EX02-U02"), entry("EX01-U02", 2)] };
    const report = await analyze(squad);
    expect(report).toMatchObject({ known: 3, total: 3, required: 3, squadLegal: true });
    expect(report.observations.find(item => item.id === "reach-concentration")).toMatchObject({
      attention: true, evidence: expect.arrayContaining([expect.stringMatching(/Gundam Pharact.*Range 5/)]),
    });
    const mixed = await analyze(squadWith("EX02-U02", "PA01-U03", "EX01-U02"));
    expect(mixed.observations.map(item => item.id)).not.toContain("reach-concentration");
    expect(mixed.observations.find(item => item.id === "damage-options")?.evidence.join(" ")).toContain("expected damage");
  });

  it("offers a Builder-legal replacement and withholds it if a linked deck is invalid", async () => {
    const squad = { ...squadWith(), entries: [entry("EX01-U02", 3)] };
    const before = structuredClone(squad);
    const report = await analyze(squad);
    const reach = report.observations.find(item => item.id === "short-reach")!;
    expect(reach).toMatchObject({ confidence: "Verified", attention: true });
    const suggestedName = /^Try one (.*) \(Range \d+\)/.exec(reach.actions[0])?.[1];
    const suggested = cards.find(item => item.name === suggestedName);
    expect(suggested).toBeDefined();
    const preview = { ...squad, entries: [entry("EX01-U02", 2), { cardId: suggested!.id, quantity: 1 }] };
    expect(validateBuild(preview, cards).filter(issue => issue.severity === "error")).toEqual([]);
    const invalidDeck = deckFor(squad, "EX02-T03");
    const guarded = await analyze(squad, undefined, [squad, invalidDeck]);
    expect(guarded.observations.find(item => item.id === "short-reach")?.actions[0]).toMatch(/^Use terrain/);
    expect(squad).toEqual(before);
  });

  it("separates printed HP, native mobility and control from selected Tactics and active Shields", async () => {
    const squad = squadWith("ST01-U04", "ST01-U05", "EX01-U02");
    const deck = deckFor(squad, "ST01-T10", "ST01-T13", "EX02-T03");
    const report = await analyze(squad, deck);
    const observation = (id: string) => report.observations.find(item => item.id === id)!;
    expect(observation("hp-spread").evidence.join(" ")).toMatch(/HP/);
    expect(observation("role-defense").evidence.join(" ")).toContain("grants 1 Shield Upgrade");
    expect(observation("role-defense").limitations).toContain("Active Shields are unknown");
    expect(observation("role-mobility").evidence.join(" ")).toMatch(/Unit · .*Three-Times Faster/);
    expect(observation("role-mobility").evidence.join(" ")).toContain("Selected deck · Crimson Execution");
    expect(observation("role-mobility").evidence.join(" ")).not.toContain("Iśvara Assault");
    expect(observation("role-control").evidence.join(" ")).toContain("Heat Rod");
    expect(observation("tactics-dependency")).toMatchObject({ confidence: "Conditional" });
    expect(observation("tactics-dependency").evidence.join(" ")).toContain("Crimson Execution");
    expect((await analyze(squad, { ...deck, squadId: "unrelated" })).observations.map(item => item.id))
      .not.toContain("tactics-dependency");
  });

  it("withholds unsupported conclusions for incomplete, edited and missing selections", async () => {
    const incomplete = await analyze(squadWith("EX01-U02"));
    expect(incomplete).toMatchObject({ known: 1, total: 1, required: 3, squadLegal: false });
    expect(incomplete.observations.find(item => item.id === "short-reach")?.confidence).toBe("Conditional");
    const edited = { ...card("PA01-U02"), locallyEdited: true };
    const catalog = cards.map(item => item.id === edited.id ? edited : item);
    const pinned = await verifiedSynergyCatalog(catalog);
    const squad = squadWith("PA01-U02");
    squad.entries.push({ cardId: "missing-card", quantity: 1 });
    const report = await analyzeSquadWeakness({
      squad, catalog, builds: [squad], verified: pinned, profiles: await loadWeaknessProfiles(pinned),
    });
    expect(report).toMatchObject({ known: 0, total: 2, skipped: [edited.name, "missing-card"] });
    expect(report.observations.every(item => item.confidence === "Insufficient data" && !item.attention)).toBe(true);
  });

  it("does not infer defense from the disputed Guncannon text or synergy from shared traits", async () => {
    const gun = await analyze(squadWith("PA01-U02"));
    expect(gun.observations.find(item => item.id === "role-defense")?.confidence).toBe("Insufficient data");
    const shared = await analyze(squadWith("EX02-U02", "EX02-U03"));
    expect(shared.observations.map(item => item.id)).not.toContain("synergy-dependency");
  });
});
