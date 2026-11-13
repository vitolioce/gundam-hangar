import { describe, expect, it } from "vitest";
import printedJson from "../src/data/intelligence/printed.json";
import semanticsJson from "../src/data/intelligence/semantics.json";
import { cards } from "../src/domain/catalog";
import { applyFullPower, endActivation, resolveAttack, type ActivationState, type AttackInput } from "../src/domain/intelligence/combat";
import { printedDataSchema } from "../src/domain/intelligence/printed";
import { validateSemanticsData } from "../src/domain/intelligence/semantics";
import type { Card } from "../src/domain/schemas";

const vidar = cards.find(card => card.code === "ST01-U06")!;
const wing = cards.find(card => card.code === "ST01-U02")!;
const limiter = cards.find(card => card.code === "ST01-T16")!;
const warEdge = cards.find(card => card.code === "ST01-T11")!;

function activation(card: Card): ActivationState {
  return {
    status: "active", unitCardId: card.id, deployed: true, timeline: 8, energy: 2,
    primaryUsed: false, fullPower: null, tacticsUsed: { attacker: false, defender: false },
  };
}

const attack: AttackInput = {
  card: vidar,
  weapon: "Burst Saber",
  activation: activation(vidar),
  target: { deployed: true, enemy: true, hp: 5, activeShields: 2, victoryPoints: 7 },
  position: { distance: 1, engagement: "with-target" },
  otherEffects: "none",
  accuracy: 0,
  strengthUpgrades: 0,
  dice: [1, 2, 3, 4, 5, 8, 9, 10],
};
const response = { card: limiter, window: "before-attack-roll", player: "attacker", inHand: true } as const;
const command = { card: wing, window: "command", activation: activation(wing) } as const;

describe("Burst Saber", () => {
  it("resolves fixed dice, multiple crits, partial shields, defeat and paid Timeline", async () => {
    await expect(resolveAttack(attack)).resolves.toMatchObject({
      status: "resolved", timelineCost: 4, activation: { timeline: 12, primaryUsed: true },
      strength: 8, hits: 5, misses: 3, criticalHits: 2, criticalDamageBonus: 2,
      damageBeforeShields: 7, shieldsUsed: 2, activeShieldsRemaining: 0, damage: 5, hpRemaining: 0,
      defeat: { destination: "reserve", timelinePenalty: 2, victoryPoints: 7 },
      declaredPreconditions: { position: attack.position, otherEffects: "none" },
    });
    expect(attack.activation.timeline).toBe(8);
  });

  it("consumes only the shields that absorb damage and still resolves the critical bonus", async () => {
    await expect(resolveAttack({ ...attack, target: { ...attack.target, activeShields: 8 } }))
      .resolves.toMatchObject({
        status: "resolved", criticalDamageBonus: 2, shieldsUsed: 7, activeShieldsRemaining: 1,
        damage: 0, hpRemaining: 5, defeat: null,
      });
  });

  it.each([[2, 7], [-2, 3]])("applies Accuracy %i while preserving natural 1, 9 and 10", async (accuracy, hits) => {
    await expect(resolveAttack({ ...attack, accuracy })).resolves.toMatchObject({
      status: "resolved", hits, criticalHits: 2,
    });
  });

  it("does not turn modified results into criticals", async () => {
    await expect(resolveAttack({ ...attack, accuracy: 3, dice: Array(8).fill(8) })).resolves.toMatchObject({
      status: "resolved", hits: 8, criticalHits: 0, criticalDamageBonus: 0,
    });
  });

  it("adds Strength Upgrade dice and checks the exact roll length and d10 faces", async () => {
    await expect(resolveAttack({ ...attack, strengthUpgrades: 1, dice: [...attack.dice, 1] }))
      .resolves.toMatchObject({ status: "resolved", strength: 9 });
    await expect(resolveAttack({ ...attack, strengthUpgrades: 1 }))
      .resolves.toMatchObject({ status: "invalid", reason: "wrong-dice-count" });
    await expect(resolveAttack({ ...attack, dice: [11, ...attack.dice.slice(1)] }))
      .resolves.toMatchObject({ status: "invalid", reason: "invalid-d10" });
  });

  it("requires position and other effects to be accounted for", async () => {
    await expect(resolveAttack({ ...attack, position: undefined }))
      .resolves.toMatchObject({ status: "unsupported", reason: "missing-position" });
    await expect(resolveAttack({ ...attack, otherEffects: undefined }))
      .resolves.toMatchObject({ status: "unsupported", reason: "other-effects" });
    await expect(resolveAttack({ ...attack, position: { distance: 1, engagement: "with-other-only" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "target-out-of-range-or-engagement" });
    await expect(resolveAttack({ ...attack, target: { ...attack.target, enemy: false } }))
      .resolves.toMatchObject({ status: "invalid", reason: "invalid-target" });
  });
});

describe("Full Power", () => {
  it("pays Energy, allows one Command use and expires at activation end", async () => {
    const result = await applyFullPower(command);
    expect(result).toMatchObject({
      status: "applied", energyCost: 1,
      activation: { energy: 1, timeline: 8, fullPower: { strengthBonus: 3, duration: "activation" } },
    });
    if (result.status !== "applied") throw new Error(result.reason);
    await expect(applyFullPower({ ...command, activation: result.activation }))
      .resolves.toMatchObject({ status: "invalid", reason: "command-already-used" });
    const ended = endActivation(result.activation);
    expect(ended).toMatchObject({ status: "ended", fullPower: null, energy: 1 });
    await expect(applyFullPower({ ...command, activation: ended }))
      .resolves.toMatchObject({ status: "invalid", reason: "wrong-active-unit" });
  });

  it("requires the right active unit, window and sufficient Energy", async () => {
    await expect(applyFullPower({ ...command, activation: { ...command.activation, energy: 0 } }))
      .resolves.toMatchObject({ status: "invalid", reason: "insufficient-energy" });
    await expect(applyFullPower({ ...command, window: "before-attack-roll" }))
      .resolves.toMatchObject({ status: "invalid", reason: "wrong-window" });
    await expect(applyFullPower({ ...command, activation: activation(vidar) }))
      .resolves.toMatchObject({ status: "invalid", reason: "wrong-active-unit" });
  });
});

describe("Limiter Release", () => {
  it("boosts one roll and records the Tactics limit independently for each player", async () => {
    const dice = [...attack.dice, 1, 1, 1];
    const boosted = await resolveAttack({ ...attack, response, dice });
    expect(boosted).toMatchObject({ status: "resolved", strength: 11, activation: { tacticsUsed: { attacker: true, defender: false } } });
    if (boosted.status !== "resolved") throw new Error(boosted.reason);
    await expect(resolveAttack({ ...attack, activation: boosted.activation }))
      .resolves.toMatchObject({ status: "unsupported", reason: "primary-action-unavailable" });
    await expect(resolveAttack({ ...attack, activation: activation(vidar) }))
      .resolves.toMatchObject({ status: "resolved", strength: 8 });
    const usedTactics = { ...attack, activation: { ...attack.activation, tacticsUsed: boosted.activation.tacticsUsed } };
    await expect(resolveAttack({ ...usedTactics, response, dice }))
      .resolves.toMatchObject({ status: "invalid", reason: "tactics-limit" });
    await expect(resolveAttack({ ...usedTactics, response: { ...response, player: "defender" }, dice }))
      .resolves.toMatchObject({ status: "resolved", activation: { tacticsUsed: { attacker: true, defender: true } } });
  });

  it("rejects the wrong window and a card outside the hand", async () => {
    await expect(resolveAttack({ ...attack, response: { ...response, window: "after-attack-roll" } }))
      .resolves.toMatchObject({ status: "invalid", reason: "wrong-window" });
    await expect(resolveAttack({ ...attack, response: { ...response, inHand: false } }))
      .resolves.toMatchObject({ status: "invalid", reason: "tactics-card-not-in-hand" });
  });
});

describe("semantic coverage", () => {
  it("reports War Edge as pending and rejects unmodeled attacks", async () => {
    await expect(resolveAttack({ ...attack, card: warEdge, weapon: "Beam Sword" })).resolves.toMatchObject({
      status: "unsupported", reason: "spatial-resolution", diagram: "printed-attack-diagram",
      image: "/images/bandai/st01-t11.webp",
    });
    await expect(resolveAttack({ ...attack, weapon: "Handguns" }))
      .resolves.toMatchObject({ status: "unsupported", reason: "unmodeled-section" });
  });

  it("rejects edited, personal and mismatched revisions despite matching codes", async () => {
    await expect(resolveAttack({ ...attack, card: { ...vidar, locallyEdited: true } }))
      .resolves.toMatchObject({ status: "unsupported", reason: "unverified-card" });
    await expect(resolveAttack({ ...attack, card: { ...vidar, source: { ...vidar.source, kind: "personal" } } }))
      .resolves.toMatchObject({ status: "unsupported", reason: "unverified-card" });
    await expect(resolveAttack({ ...attack, card: { ...vidar, name: "Other revision" } }))
      .resolves.toMatchObject({ status: "unsupported", reason: "catalog-revision-mismatch" });
  });

  it("validates the semantic records and rejects stale image references", () => {
    const printed = printedDataSchema.parse(printedJson);
    expect(validateSemanticsData(semanticsJson, printed).records).toHaveLength(12);
    const data = structuredClone(semanticsJson);
    data.records[0].imageSha256 = "0".repeat(64);
    expect(() => validateSemanticsData(data, printed)).toThrow(/semantic source revision mismatch/);
  });
});
