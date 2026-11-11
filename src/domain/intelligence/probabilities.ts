import { classifyAttackDie, prepareAttack, resolveCombatDamage, type AttackInput } from "./combat";

export type AttackProbabilityInput = Omit<AttackInput, "dice" | "strengthUpgrades">;
export type CriticalDamage =
  | { kind: "fixed"; amount: number }
  | { kind: "per-critical"; amount: number; cap: number }
  | { kind: "extra-dice"; dice: number };

interface RollState {
  hits: number;
  criticals: number;
  count: bigint;
}

function countRolls(dice: number, accuracy: number, criticalFrom: number) {
  const faces = Array.from({ length: 10 }, (_, index) => classifyAttackDie(index + 1, accuracy, criticalFrom));
  const critical = BigInt(faces.filter(face => face.critical).length);
  const miss = BigInt(faces.filter(face => !face.hit).length);
  const hit = 10n - critical - miss;
  const counts: bigint[][][] = [[[1n]]];
  for (let rolled = 1; rolled <= dice; rolled++) {
    const next = Array.from({ length: rolled + 1 }, (_, hits) => Array<bigint>(hits + 1).fill(0n));
    counts[rolled - 1].forEach((row, hits) => row.forEach((count, criticals) => {
      next[hits][criticals] += count * miss;
      next[hits + 1][criticals] += count * hit;
      next[hits + 1][criticals + 1] += count * critical;
    }));
    counts.push(next);
  }
  return counts.map(table => table.flatMap((row, hits) =>
    row.flatMap((count, criticals) => count === 0n ? [] : [{ hits, criticals, count }]),
  ));
}

const outcomesFor = (dice: number) => 10n ** BigInt(dice);

export function computeDamageDistribution(input: {
  strength: number; accuracy: number; criticalFrom?: number; critical: CriticalDamage;
  afterRoll?: "set-critical" | "reroll-three-misses";
  activeShields: number; hp?: number;
}) {
  const { strength, accuracy, criticalFrom = 9, critical, afterRoll, activeShields, hp } = input;
  const extraDice = critical.kind === "extra-dice" ? critical.dice : 0;
  const maxRerolls = afterRoll === "reroll-three-misses" ? Math.min(3, strength) : 0;
  const rolls = countRolls(Math.max(strength, extraDice), accuracy, criticalFrom);
  const totalOutcomes = outcomesFor(strength + maxRerolls + extraDice);
  const probability = (count: bigint) => Number(count) / Number(totalOutcomes);
  const hitCounts = Array<bigint>(strength + extraDice + 1).fill(0n);
  const gross: bigint[] = [];
  const net: bigint[] = [];
  const received: bigint[] = [];
  let criticalCount = 0n;
  let defeatCount = 0n;

  function accumulate({ hits, criticals, count }: RollState) {
    hitCounts[hits] += count;
    if (criticals > 0) criticalCount += count;
    const bonus = critical.kind === "fixed" ? critical.amount
      : critical.kind === "per-critical" ? Math.min(critical.cap, criticals * critical.amount) : 0;
    const result = resolveCombatDamage(hits, criticals > 0, bonus, activeShields, hp ?? Number.MAX_SAFE_INTEGER);
    gross[result.damageBeforeShields] = (gross[result.damageBeforeShields] ?? 0n) + count;
    net[result.damage] = (net[result.damage] ?? 0n) + count;
    if (hp !== undefined) {
      const loss = hp - result.hpRemaining;
      received[loss] = (received[loss] ?? 0n) + count;
      if (result.hpRemaining === 0) defeatCount += count;
    }
  }

  for (const first of rolls[strength]) {
    const rerolled = Math.min(maxRerolls, strength - first.hits);
    for (const reroll of rolls[rerolled]) {
      let hits = first.hits + reroll.hits;
      let criticals = first.criticals + reroll.criticals;
      // The selected policy converts a miss first, otherwise a noncritical hit.
      if (afterRoll === "set-critical" && criticals < strength) {
        if (hits < strength) hits++;
        criticals++;
      }
      const count = first.count * reroll.count * outcomesFor(maxRerolls - rerolled);
      const added = criticals > 0 ? extraDice : 0;
      for (const extra of rolls[added]) {
        accumulate({
          hits: hits + extra.hits,
          criticals: criticals + extra.criticals,
          count: count * extra.count * outcomesFor(extraDice - added),
        });
      }
    }
  }

  function summarize(counts: bigint[]) {
    const rows = Array.from({ length: counts.length }, (_, damage) => {
      const count = counts[damage] ?? 0n;
      return { damage, count, probability: probability(count) };
    });
    const total = rows.reduce((sum, row) => sum + BigInt(row.damage) * row.count, 0n);
    const largest = rows.reduce((max, row) => row.count > max ? row.count : max, 0n);
    return {
      rows, total, expected: probability(total),
      minimum: rows.find(row => row.count > 0n)?.damage ?? 0,
      maximum: rows.length - 1,
      modes: rows.filter(row => row.count === largest).map(row => row.damage),
    };
  }

  return {
    totalOutcomes,
    hitsDistribution: hitCounts.map((count, hits) => ({ hits, count, probability: probability(count) })),
    gross: summarize(gross),
    net: summarize(net),
    received: hp === undefined ? undefined : summarize(received),
    criticalCount, criticalProbability: probability(criticalCount),
    defeatCount, defeatProbability: probability(defeatCount),
  };
}

export async function calculateAttackProbabilities(input: AttackProbabilityInput) {
  const attack = await prepareAttack({ ...input, strengthUpgrades: 0 });
  if (attack.status !== "ready") return attack;
  const result = computeDamageDistribution({
    strength: attack.strength, accuracy: input.accuracy,
    critical: { kind: "fixed", amount: attack.criticalDamageBonus },
    activeShields: input.target.activeShields, hp: input.target.hp,
  });
  return {
    status: "calculated", baseStrength: attack.baseStrength, strength: attack.strength,
    timelineCost: attack.timelineCost, ...result,
    damageDistribution: result.net.rows, totalDamage: result.net.total, expectedDamage: result.net.expected,
  } as const;
}
