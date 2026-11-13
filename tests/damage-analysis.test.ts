import { describe, expect, it } from "vitest";
import { cards } from "../src/domain/catalog";
import { analyzeWeaponDamage, listDamageWeapons, type DamageScenario, type DamageSetup } from "../src/domain/intelligence/damage-analysis";
import { computeDamageDistribution } from "../src/domain/intelligence/probabilities";

const card = (code: string) => cards.find(item => item.code === code)!;
const scenario: DamageScenario = { accuracy: 0, activeShields: 0 };
const setup: DamageSetup = { strengthUpgrades: 0, values: {}, afterRoll: "none" };

async function analyze(code: string, name: string, context = scenario, modifiers = setup) {
  const result = await analyzeWeaponDamage(card(code), name, context, modifiers);
  if (result.status !== "calculated") throw new Error(result.reason);
  return result;
}

describe("weapon damage analysis", () => {
  it("offers verified base distributions for all 29 printed weapons and exposes the partial weapon", async () => {
    const units = cards.filter(item => item.kind === "unit" && item.set !== "DX01");
    const profiles = await Promise.all(units.map(async unit => ({ unit, weapons: await listDamageWeapons(unit) })));
    expect(profiles).toHaveLength(15);
    expect(profiles.flatMap(item => item.weapons)).toHaveLength(29);
    expect(profiles.flatMap(item => item.weapons).filter(weapon => weapon.rules.missing).map(weapon => weapon.name)).toEqual(["Beam Saber"]);
    for (const { unit, weapons } of profiles) {
      for (const weapon of weapons) {
        const result = await analyze(unit.code!, weapon.name);
        expect(result.gross.rows[0].damage).toBe(0);
        expect(result.gross.rows.reduce((total, row) => total + row.count, 0n)).toBe(result.totalOutcomes);
      }
    }
    await expect(listDamageWeapons({ ...units[0], locallyEdited: true })).resolves.toEqual([]);
    await expect(listDamageWeapons({ ...units[0], name: "Other revision" })).resolves.toEqual([]);
  });

  it("counts Zaku Bazooka's +2 once and excludes the Dash and Char Kick", async () => {
    const result = await analyze("ST01-U04", "Zaku Bazooka", { accuracy: 0, activeShields: 2, hp: 3 });
    expect(result.gross.maximum).toBe(9);
    expect(result.gross.rows[9].count).toBe(7n ** 7n - 5n ** 7n);
    expect(result.net.maximum).toBe(7);
    expect(result.received?.maximum).toBe(3);
    expect(result.received?.rows[3].count).toBe(result.defeatCount);
  });

  it("gives Wing four natural critical faces and caps the bonus per critical at four", async () => {
    const result = await analyze("ST01-U02", "Twin Buster Rifle");
    expect(result.strength).toBe(6);
    expect(result.criticalCount).toBe(10n ** 6n - 6n ** 6n);
    expect(result.gross.maximum).toBe(10);
    expect(result.gross.rows[10].count).toBe(15n * 4n ** 4n * 3n ** 2n + 6n * 4n ** 5n * 3n + 4n ** 6n);
    const powered = await analyze("ST01-U02", "Twin Buster Rifle", scenario, { ...setup, values: { fullPower: 1 } });
    expect(powered.strength).toBe(9);
    expect(powered.gross.maximum).toBe(13);
    const negative = await analyze("ST01-U02", "Beam Saber", { ...scenario, accuracy: -100 });
    expect(negative.gross.rows[4].count).toBe(4n ** 4n);
  });

  it("adds the two critical dice once and weights the conditional branches on one denominator", async () => {
    const result = await analyze("EX02-U02", "Beak Foot");
    expect(result.totalOutcomes).toBe(100000n);
    expect(result.gross.rows[0].count).toBe(2700n);
    expect(result.gross.maximum).toBe(5);
    expect(result.gross.rows[5].count).toBe((7n ** 3n - 5n ** 3n) * 7n ** 2n);
  });

  it("supports applying the after-roll die conversion or an allied reroll as separate options", async () => {
    const burst = await analyze("EX02-U01", "Beam Rifle", scenario, { ...setup, afterRoll: "permetBurst" });
    expect(burst.criticalProbability).toBe(1);
    expect(burst.gross.minimum).toBe(3);
    expect(burst.gross.rows[0].count).toBe(0n);
    const reroll = await analyze("EX02-U02", "Beak Foot", scenario, {
      ...setup, afterRoll: "inspiringPresence", inspiring: card("PA01-U01"),
    });
    expect(reroll.totalOutcomes).toBe(10n ** 8n);
    expect(reroll.gross.rows[0].count).toBe(3n ** 6n * 100n);
    expect(reroll.gross.rows.reduce((sum, row) => sum + row.count, 0n)).toBe(reroll.totalOutcomes);
  });

  it("uses verified Strength, Accuracy and Shield modifiers", async () => {
    const guncannon = await analyze("PA01-U02", "Beam Rifle", scenario, { ...setup, values: { firingLine: 1 } });
    expect(guncannon).toMatchObject({ strength: 8, accuracy: 1 });
    const pharact = await analyze("EX02-U02", "Beam Arquebus", { ...scenario, activeShields: 4 });
    expect(pharact.shields).toBe(0);
    expect(pharact.gross).toEqual(pharact.net);
    const torohachi = await analyze("EX01-U02", "Armored Frame", scenario, { ...setup, values: { shieldUpgrades: 5 } });
    expect(torohachi.gross.maximum).toBe(7);
    const checked = await analyze("ST01-U04", "Heat Hawk", { ...scenario, activeShields: 2 }, {
      ...setup, values: { checkmate: 2 }, limiter: card("ST01-T16"),
    });
    expect(checked).toMatchObject({ accuracy: 2, strength: 7, shields: 1 });
    await expect(analyzeWeaponDamage(card("ST01-U04"), "Heat Hawk", scenario, {
      ...setup, values: { checkmate: 2 },
    })).resolves.toMatchObject({ status: "invalid" });
  });

  it("keeps zero bins and returns all tied modes", () => {
    const result = computeDamageDistribution({
      strength: 1, accuracy: -2, critical: { kind: "fixed", amount: 0 }, activeShields: 0,
    });
    expect(result.gross.modes).toEqual([0, 1]);
    expect(result.gross.rows.map(row => row.probability)).toEqual([0.5, 0.5]);
    const fixed = computeDamageDistribution({
      strength: 1, accuracy: -100, critical: { kind: "fixed", amount: 2 }, activeShields: 0,
    });
    expect(fixed.gross.rows.map(row => row.probability)).toEqual([0.8, 0, 0, 0.2]);
  });
});
