import { describe, expect, it } from "vitest";
import { cards } from "../src/domain/catalog";
import { classifyAttackDie, resolveAttack } from "../src/domain/intelligence/combat";
import { calculateAttackProbabilities, type AttackProbabilityInput } from "../src/domain/intelligence/probabilities";
import { listPrintedAttackProfiles } from "../src/domain/intelligence/semantics";

const vidar = cards.find(card => card.code === "ST01-U06")!;
const limiter = cards.find(card => card.code === "ST01-T16")!;
const input: AttackProbabilityInput = {
  card: vidar,
  weapon: "Burst Saber",
  activation: {
    status: "active", unitCardId: vidar.id, deployed: true, timeline: 0, energy: 0,
    primaryUsed: false, fullPower: null, tacticsUsed: { attacker: false, defender: false },
  },
  target: { deployed: true, enemy: true, hp: 5, activeShields: 2, victoryPoints: 7 },
  position: { distance: 1, engagement: "none" },
  otherEffects: "none",
  accuracy: 0,
};

async function calculated(overrides: Partial<AttackProbabilityInput> = {}) {
  const result = await calculateAttackProbabilities({ ...input, ...overrides });
  if (result.status !== "calculated") throw new Error(result.reason);
  return result;
}

function selectWeapon(code: string, weapon: string): AttackProbabilityInput {
  const card = cards.find(card => card.code === code)!;
  return { ...input, card, weapon, activation: { ...input.activation, unitCardId: card.id } };
}

describe("exact attack probabilities", () => {
  it.each([[-100, 2], [-2, 5], [0, 7], [2, 9], [100, 9]])(
    "counts d10 faces at Accuracy %i without modifying critical faces",
    async (accuracy, hitFaces) => {
      const dice = Array.from({ length: 10 }, (_, i) => classifyAttackDie(i + 1, accuracy));
      expect(dice.filter(die => die.hit)).toHaveLength(hitFaces);
      expect(dice.filter(die => die.critical).map(die => die.face)).toEqual([9, 10]);
      const result = await calculated({ accuracy });
      expect(result.hitsDistribution[8].count).toBe(BigInt(hitFaces) ** 8n);
      expect(result.criticalCount).toBe(10n ** 8n - 8n ** 8n);
      expect(result.hitsDistribution.reduce((sum, row) => sum + row.count, 0n)).toBe(result.totalOutcomes);
      expect(result.damageDistribution.reduce((sum, row) => sum + row.count, 0n)).toBe(result.totalOutcomes);
    },
  );

  it("uses the same net damage and defeat rule as fixed rolls and adds the critical bonus once", async () => {
    const result = await calculated();
    expect(result.totalOutcomes).toBe(100000000n);
    expect(result.expectedDamage).toBeCloseTo(5.2654617, 10);
    expect(result.damageDistribution.at(-1)).toMatchObject({
      damage: 8, count: 7n ** 8n - 5n ** 8n,
    });
    expect(result.defeatCount).toBe(71927065n);

    for (const [face, damage, defeated] of [[1, 0, false], [4, 6, true], [10, 8, true]] as const) {
      const fixed = await resolveAttack({ ...input, dice: Array(8).fill(face), strengthUpgrades: 0 });
      expect(fixed).toMatchObject({ status: "resolved", damage });
      if (fixed.status !== "resolved") throw new Error(fixed.reason);
      expect(Boolean(fixed.defeat)).toBe(defeated);
      expect(result.damageDistribution.find(row => row.damage === fixed.damage)?.count).toBeGreaterThan(0n);
    }
  });

  it("keeps all outcomes at zero with full mitigation and reports impossible defeat", async () => {
    const result = await calculated({ target: { ...input.target, hp: 1, activeShields: 10 } });
    expect(result.damageDistribution).toEqual([{ damage: 0, count: result.totalOutcomes, probability: 1 }]);
    expect(result.expectedDamage).toBe(0);
    expect(result.defeatProbability).toBe(0);
    expect(result.criticalProbability).toBeCloseTo(0.83222784, 10);
  });

  it("adds Limiter Release dice only when the response can be played", async () => {
    const response = { card: limiter, window: "before-attack-roll", player: "attacker", inHand: true } as const;
    const result = await calculated({ response });
    expect(result).toMatchObject({ baseStrength: 8, strength: 11, timelineCost: 4, totalOutcomes: 10n ** 11n });
    expect(result.criticalCount).toBe(10n ** 11n - 8n ** 11n);
    expect(result.defeatCount).toBe(95031434890n);
    await expect(calculateAttackProbabilities({
      ...input, response, activation: { ...input.activation, tacticsUsed: { attacker: true, defender: false } },
    })).resolves.toMatchObject({ status: "invalid", reason: "tactics-limit" });
  });

  it("returns no distribution for missing preconditions or invalid target data", async () => {
    await expect(calculateAttackProbabilities({ ...input, position: undefined }))
      .resolves.toMatchObject({ status: "unsupported", reason: "missing-position" });
    await expect(calculateAttackProbabilities({ ...input, position: { distance: 2, engagement: "none" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "target-out-of-range-or-engagement" });
    await expect(calculateAttackProbabilities({ ...input, target: { ...input.target, hp: 0 } }))
      .resolves.toMatchObject({ status: "invalid", reason: "invalid-combat-state" });
  });

  it("lists only verified revisions and exposes coverage for all three new weapon pairs", async () => {
    for (const code of ["PA01-U01", "ST01-U04", "ST01-U05"]) {
      const card = cards.find(item => item.code === code)!;
      const profiles = await listPrintedAttackProfiles(card);
      expect(profiles).toHaveLength(2);
      expect(profiles.every(weapon => weapon.effect)).toBe(true);
      await expect(listPrintedAttackProfiles({ ...card, locallyEdited: true })).resolves.toEqual([]);
      await expect(listPrintedAttackProfiles({ ...card, name: "Updated card" })).resolves.toEqual([]);
    }
    const wing = cards.find(item => item.code === "ST01-U02")!;
    await expect(listPrintedAttackProfiles(wing)).resolves.toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "Twin Buster Rifle", range: { kind: "SP", diagram: "printed-attack-diagram" }, effect: undefined }),
    ]));
  });

  it("compares Elite Gundam weapons and leaves critical status out of immediate damage", async () => {
    const target = { ...input.target, hp: 3, activeShields: 1 };
    const saber = await calculated({ ...selectWeapon("PA01-U01", "Beam Saber"), target });
    const rifle = await calculated({ ...selectWeapon("PA01-U01", "Beam Rifle"), target });
    expect(saber).toMatchObject({ timelineCost: 2, defeatCount: 0n, totalOutcomes: 1000n, expectedDamage: 1.127 });
    expect(rifle).toMatchObject({ timelineCost: 3, defeatCount: 52822n, totalOutcomes: 100000n, expectedDamage: 2.50243 });
    const fixed = await resolveAttack({ ...selectWeapon("PA01-U01", "Beam Rifle"), target, strengthUpgrades: 0, dice: [10, 10, 10, 10, 10] });
    expect(fixed).toMatchObject({ status: "resolved", criticalHits: 5, criticalDamageBonus: 0, damage: 4 });
  });

  it("checks distance, Engagement and declared line of sight for ranged weapons", async () => {
    const rifle = selectWeapon("PA01-U01", "Beam Rifle");
    const position = { distance: 3, engagement: "none" } as const;
    await expect(calculateAttackProbabilities({ ...rifle, position }))
      .resolves.toMatchObject({ status: "unsupported", reason: "line-of-sight" });
    await expect(calculateAttackProbabilities({ ...rifle, position: { ...position, lineOfSight: "blocked" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "blocked-line-of-sight" });
    await expect(calculateAttackProbabilities({ ...rifle, position: { ...position, lineOfSight: "clear" } }))
      .resolves.toMatchObject({ status: "calculated", strength: 5 });
    await expect(calculateAttackProbabilities({ ...rifle, position: { ...position, distance: 4, lineOfSight: "clear" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "target-out-of-range-or-engagement" });
    await expect(calculateAttackProbabilities({ ...rifle, position: { ...position, engagement: "with-target", lineOfSight: "clear" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "target-out-of-range-or-engagement" });
  });

  it("requires the Heat Rod Pull decision and a status-free target for Epyon", async () => {
    const heatRod = selectWeapon("ST01-U05", "Heat Rod");
    await expect(calculateAttackProbabilities(heatRod))
      .resolves.toMatchObject({ status: "unsupported", reason: "pull-unresolved" });
    await expect(calculateAttackProbabilities({ ...heatRod, pull: "declined" }))
      .resolves.toMatchObject({ status: "unsupported", reason: "target-status-unresolved" });
    const target = { ...input.target, statusFree: true } as const;
    const rod = await calculated({ ...heatRod, pull: "declined", target });
    const sword = await calculated({ ...selectWeapon("ST01-U05", "Beam Sword"), target });
    expect(rod.damageDistribution.at(-1)?.damage).toBe(1);
    expect(sword.damageDistribution.at(-1)?.damage).toBe(6);
  });

  it("includes Zaku Bazooka's damage bonus and limits the result to the current combat damage", async () => {
    const result = await calculated({ ...selectWeapon("ST01-U04", "Zaku Bazooka") });
    expect(result).toMatchObject({ strength: 7, timelineCost: 4 });
    expect(result.damageDistribution.at(-1)).toMatchObject({ damage: 7, count: 7n ** 7n - 5n ** 7n });
  });
});
