import { describe, expect, it } from "vitest";
import scans from "../data-sources/dx01-images.json";
import { validateDx01 } from "../scripts/lib/validate-dx01";
import { cards as legacyCards } from "./fixtures/bandai";
import { cards, emptyFilters, filterCards, filterOptions } from "../src/domain/catalog";
import { createBuild, makeArchive, parseArchive } from "../src/domain/builds";
import { additionIssue, OPERATION_STAR_ONE, tacticsEligibility, validateBuild } from "../src/domain/rules";
import { squadExportData, squadExportText } from "../src/domain/squad-export";
import { siteUpdateSchema } from "../src/domain/site-update";
import colors from "../src/data/faction-colors.json";
import { analyzeWeaponDamage, listDamageWeapons, type DamageSetup } from "../src/domain/intelligence/damage-analysis";
import { resolveSemanticSection } from "../src/domain/intelligence/semantics";
import { findSynergies, verifiedSynergyCatalog } from "../src/domain/intelligence/synergies";
import { analyzeTacticsDeck, proposeDeckChanges } from "../src/domain/intelligence/tactics-architect";
import { analyzeSquadWeakness, loadWeaknessProfiles } from "../src/domain/intelligence/squad-weakness";
import type { Build } from "../src/domain/schemas";

const root = new URL("../", import.meta.url);
const card = (code: string) => cards.find(item => item.code === code)!;
const dx01 = cards.filter(item => item.set === "DX01");
const entry = (code: string, quantity = 1) => ({ cardId: card(code).id, quantity });
const squad = { ...createBuild("squad"), entries: ["DX01-U01", "DX01-U02", "DX01-U03"].map(code => entry(code)) };
const noOptions: DamageSetup = { strengthUpgrades: 0, values: {}, afterRoll: "none" };

describe("DX01 printed card integration", () => {
  it("includes 51 unique DX01 entries, keeps same-name cards distinct and preserves the previous sets", () => {
    expect(dx01.filter(item => item.kind === "unit")).toHaveLength(15);
    expect(dx01.filter(item => item.kind === "tactics")).toHaveLength(36);
    expect(filterCards(cards, { ...emptyFilters, set: "DX01" })).toHaveLength(51);
    expect(filterOptions(cards, "set")).toContain("DX01");
    expect(cards.filter(item => item.set !== "DX01").sort((a, b) => a.id.localeCompare(b.id)))
      .toEqual([...legacyCards].sort((a, b) => a.id.localeCompare(b.id)));
    expect(card("DX01-U01").id).not.toBe(card("PA01-U01").id);
    expect(card("DX01-U05A")).toMatchObject({ stats: { HP: 5, VP: 5 }, metadata: { "Unit Variant": "Reinforcement" } });
    expect(card("DX01-U05A")).not.toHaveProperty("stats.Timeline");
    expect(card("DX01-T23").metadata?.["Block Icon"]).toBeNull();
    const update = { schemaVersion: 1, game: "gundam-assemble", factionColors: colors };
    expect(siteUpdateSchema.safeParse({ ...update, cards: [...cards, card("DX01-U01")] }).success).toBe(false);
    expect(siteUpdateSchema.safeParse({ ...update, cards: [...cards, { ...card("DX01-U01"), id: "duplicate-code" }] }).success).toBe(false);
  });

  it("validates source crops, hashes, dimensions, text and component links", async () => {
    await expect(validateDx01(scans, cards, root)).resolves.toMatchObject({ unitCount: 15, tacticCount: 36 });
    const broken = structuredClone(scans);
    broken.images[0].sha256 = "0".repeat(64);
    await expect(validateDx01(broken, cards, root)).rejects.toThrow(/changed crop/);
    const noText = cards.map(item => item.code === "DX01-T09" ? { ...item, text: null } : item);
    await expect(validateDx01(scans, noText, root)).rejects.toThrow(/incomplete Tactics text/);
    const badStats = cards.map(item => item.kind === "unit" && item.code === "DX01-U01"
      ? { ...item, stats: { ...item.stats, HP: -1 } } : item);
    await expect(validateDx01(scans, badStats, root)).rejects.toThrow(/incomplete unit stats/);
  });

  it("uses exact signatures, printed factions and scenario labels for deck eligibility", () => {
    expect(tacticsEligibility(card("DX01-T01"), squad, cards).allowed).toBe(true);
    const otherGundam = { ...squad, entries: [entry("PA01-U01"), entry("DX01-U02"), entry("DX01-U03")] };
    expect(tacticsEligibility(card("DX01-T01"), otherGundam, cards).allowed).toBe(false);
    expect(tacticsEligibility(card("DX01-T10"), squad, cards).allowed).toBe(true);
    expect(tacticsEligibility(card("DX01-T24"), squad, cards).allowed).toBe(false);
    expect(tacticsEligibility(card("DX01-T31"), squad, cards).allowed).toBe(false);
    const scenario = { ...squad, scenario: { name: OPERATION_STAR_ONE, phases: 2 } };
    expect(tacticsEligibility(card("DX01-T31"), scenario, cards).allowed).toBe(true);
    expect(tacticsEligibility(card("DX01-T34"), scenario, cards).allowed).toBe(false);
  });

  it("allows Mass Produced copies and rejects scenario-dependent setup units in ordinary squads", () => {
    const gm = { ...squad, entries: [entry("DX01-U04", 3)] };
    expect(validateBuild(gm, cards).some(issue => issue.severity === "error")).toBe(false);
    expect(validateBuild({ ...squad, entries: [entry("DX01-U01", 3)] }, cards).map(issue => issue.code)).toContain("duplicate");
    for (const code of ["DX01-U05A", "DX01-U09A", "DX01-U11A", "DX01-U06", "DX01-U12"]) {
      expect(additionIssue(createBuild("squad"), card(code), cards)).toBeTruthy();
      expect(validateBuild({ ...squad, entries: [entry(code)] }, cards).map(issue => issue.code)).toContain("setup-unit");
    }
  });

  it("round-trips a mixed archive and uses the correct local artwork in squad exports", () => {
    const build = { ...squad, entries: [entry("DX01-U04", 2), entry("ST01-U04")] };
    const deck = { ...createBuild("deck"), squadId: build.id, entries: ["DX01-T04", "DX01-T06", "DX01-T10",
      "DX01-T13", "DX01-T14", "DX01-T15", "DX01-T28", "DX01-T29", "ST01-T10"].map(code => entry(code)) };
    const restored = parseArchive(JSON.stringify(makeArchive([build, deck])));
    expect(restored.builds).toEqual([build, deck]);
    expect(validateBuild(deck, cards, restored.builds).filter(issue => issue.severity === "error")).toEqual([]);
    expect(additionIssue(deck, card("DX01-T04"), cards, restored.builds)).toMatch(/one copy/i);
    const result = squadExportData(build, deck, cards);
    expect(result.units[0].image?.src).toBe("/images/bandai/hd/dx01-u04.webp");
    expect(squadExportText(result)).toContain("DX01-T04 · Response · Signature: Federation Backbone");
  });

  it("normalizes exact distributions for 23 unit and two Tactics weapons with DX01 inputs", async () => {
    const profiles = await Promise.all(dx01.map(async item => ({ item, weapons: await listDamageWeapons(item) })));
    expect(profiles.flatMap(item => item.weapons)).toHaveLength(25);
    const context = { accuracy: 0, activeShields: 0 };
    for (const { item, weapons } of profiles) {
      for (const weapon of weapons) {
        const result = await analyzeWeaponDamage(item, weapon.name, context, noOptions);
        if (result.status !== "calculated") throw new Error(result.reason);
        expect(result.gross.rows.reduce((sum, row) => sum + row.count, 0n)).toBe(result.totalOutcomes);
      }
    }
    const highVp = await analyzeWeaponDamage(card("DX01-U01"), "Hyper Bazooka", context,
      { ...noOptions, values: { dxHighVp: 1 } });
    expect(highVp).toMatchObject({ strength: 10, gross: { maximum: 14 } });
    await expect(analyzeWeaponDamage(card("DX01-U04"), "Beam Spray Gun", { ...context, accuracy: -1 }, noOptions))
      .resolves.toMatchObject({ accuracy: 0 });
    await expect(analyzeWeaponDamage(card("DX01-T01"), "Beam Rifle", context, noOptions))
      .resolves.toMatchObject({ timelineCost: 0, gross: { maximum: 10 } });
    await expect(analyzeWeaponDamage(card("DX01-T01"), "Beam Rifle", context, { ...noOptions, limiter: card("ST01-T16") }))
      .resolves.toMatchObject({ status: "invalid" });
    await expect(resolveSemanticSection(card("DX01-U09"), "attack", "Arm Mega Particle Cannon"))
      .resolves.toMatchObject({ status: "unsupported", reason: "spatial-resolution" });
  });

  it("exposes conditional interactions, legal deck suggestions and weakness evidence", async () => {
    const verified = await verifiedSynergyCatalog(cards);
    const deck: Build = { ...createBuild("deck"), squadId: squad.id, entries: ["DX01-T01", "DX01-T02", "DX01-T03",
      "DX01-T06", "DX01-T07", "DX01-T10", "DX01-T13", "DX01-T14", "DX01-T15"].map(code => entry(code)) };
    const review = analyzeTacticsDeck(squad, deck, cards, verified);
    expect(review.legal).toBe(true);
    expect(review.cards.find(row => row.card.code === "DX01-T01")).toMatchObject({ category: "Response", timeline: 0, verified: true });
    const alternative = proposeDeckChanges(squad, deck, cards, review).find(item => item.add.card.code === "DX01-T08");
    expect(alternative?.legal).toBe(true);
    expect(validateBuild(alternative!.preview, cards, [squad]).some(issue => issue.severity === "error")).toBe(false);
    const mixed = { ...squad, entries: [entry("DX01-U09"), entry("ST01-U04"), entry("DX01-U04")] };
    expect(findSynergies({ squad: mixed, catalog: cards, verified }).matches.find(item => item.relationship.id === "dx01-zeong-char"))
      .toMatchObject({ relationship: { status: "conditional" } });
    const weakness = await analyzeSquadWeakness({ squad, deck, builds: [squad, deck], catalog: cards, verified,
      profiles: await loadWeaknessProfiles(verified) });
    expect(weakness).toMatchObject({ known: 3, deckCoverage: { known: 9, legal: true } });
    expect(weakness.observations.find(item => item.id === "role-mobility")?.evidence.join(" ")).toContain("Federation Icon");
  });
});
