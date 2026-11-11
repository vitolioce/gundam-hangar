import type { Card } from "../schemas";
import { resolveSemanticSection } from "./semantics";

type Player = "attacker" | "defender";
type Window = "command" | "before-attack-roll" | "after-attack-roll" | "after-combat-damage";

export interface ActivationState {
  readonly status: "active" | "ended";
  readonly unitCardId: string;
  readonly deployed: boolean;
  readonly timeline: number;
  readonly energy: number;
  readonly primaryUsed: boolean;
  readonly fullPower: null | { readonly strengthBonus: number; readonly duration: "activation" };
  readonly tacticsUsed: Readonly<Record<Player, boolean>>;
}

export interface AttackInput {
  readonly card: Card;
  readonly weapon: string;
  readonly activation: ActivationState;
  readonly target: {
    readonly deployed: boolean;
    readonly enemy: boolean;
    readonly hp: number;
    readonly activeShields: number;
    readonly victoryPoints: number;
    readonly statusFree?: true;
  };
  readonly position?: {
    readonly distance: number;
    readonly engagement: "none" | "with-target" | "with-other-only";
    readonly lineOfSight?: "clear" | "blocked";
  };
  readonly pull?: "declined";
  readonly otherEffects?: "none";
  readonly accuracy: number;
  readonly strengthUpgrades: number;
  readonly dice: readonly number[];
  readonly response?: {
    readonly card: Card;
    readonly window: Window;
    readonly player: Player;
    readonly inHand: boolean;
  };
}

function invalid<T extends string>(reason: T) {
  return { status: "invalid", reason } as const;
}

function unsupported<T extends string>(reason: T) {
  return { status: "unsupported", reason } as const;
}

function nonnegativeInteger(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export async function applyFullPower(input: {
  readonly card: Card;
  readonly activation: ActivationState;
  readonly window: Window;
}) {
  const { card, activation, window } = input;
  const ability = await resolveSemanticSection(card, "ability", "Full Power");
  if (ability.status === "unsupported") return ability;
  if (ability.effect.kind !== "command-strength" || ability.section.kind !== "ability" ||
    typeof ability.section.energyCost !== "number") return unsupported("unmodeled-command");
  if (window !== "command") return invalid("wrong-window");
  if (activation.status !== "active" || activation.unitCardId !== card.id || activation.deployed !== true) {
    return invalid("wrong-active-unit");
  }
  if (activation.fullPower !== null) return invalid("command-already-used");
  if (!nonnegativeInteger(activation.energy)) return invalid("invalid-energy");
  const energyCost = ability.section.energyCost;
  if (activation.energy < energyCost) return invalid("insufficient-energy");
  return {
    status: "applied",
    energyCost,
    activation: {
      ...activation,
      energy: activation.energy - energyCost,
      fullPower: { strengthBonus: ability.effect.amount, duration: ability.effect.duration },
    },
  } as const;
}

export function endActivation(activation: ActivationState): ActivationState {
  return { ...activation, status: "ended", fullPower: null };
}

async function strengthFromResponse(response: NonNullable<AttackInput["response"]>, activation: ActivationState) {
  const tactic = await resolveSemanticSection(response.card, "tactic", "Limiter Release");
  if (tactic.status === "unsupported") return tactic;
  if (tactic.effect.kind !== "response-strength") return unsupported("unmodeled-response");
  if (response.window !== "before-attack-roll") return invalid("wrong-window");
  if (response.inHand !== true) return invalid("tactics-card-not-in-hand");
  if (activation.tacticsUsed[response.player]) return invalid("tactics-limit");
  return { status: "applied", bonus: tactic.effect.amount } as const;
}

export async function prepareAttack(input: Omit<AttackInput, "dice">) {
  const { card, weapon, activation, target, position, accuracy, strengthUpgrades, response } = input;
  const attack = await resolveSemanticSection(card, "attack", weapon);
  if (attack.status === "unsupported") return attack;
  if (attack.effect.kind !== "attack" || attack.section.kind !== "attack" ||
    attack.section.range.kind !== "numeric") return unsupported("unmodeled-attack");

  if (activation.status !== "active" || activation.unitCardId !== card.id || activation.deployed !== true) {
    return invalid("wrong-active-unit");
  }
  if (activation.primaryUsed !== false) return unsupported("primary-action-unavailable");
  if (target.deployed !== true || target.enemy !== true) return invalid("invalid-target");
  if (!position || !nonnegativeInteger(position.distance) ||
    !["none", "with-target", "with-other-only"].includes(position.engagement)) {
    return unsupported("missing-position");
  }
  if (input.otherEffects !== "none" || activation.fullPower !== null) return unsupported("other-effects");
  if (position.distance < 1 || position.distance > attack.section.range.value ||
    position.engagement === "with-other-only" ||
    (position.engagement === "with-target" && position.distance !== 1)) {
    return invalid("target-out-of-range-or-engagement");
  }
  if (position.distance > 1 && position.lineOfSight === "blocked") return invalid("blocked-line-of-sight");
  if (position.distance > 1 && position.lineOfSight !== "clear") return unsupported("line-of-sight");
  if (attack.effect.optionalPull && input.pull !== "declined") return unsupported("pull-unresolved");
  if (attack.effect.requiresStatusFreeTarget && target.statusFree !== true) {
    return unsupported("target-status-unresolved");
  }

  const timelineCost = attack.section.timelineCost;
  const timeline = activation.timeline + timelineCost;
  if (!nonnegativeInteger(target.hp) || target.hp === 0 || !nonnegativeInteger(target.activeShields) ||
    !nonnegativeInteger(target.victoryPoints) || !nonnegativeInteger(activation.timeline) ||
    !nonnegativeInteger(timeline) || !Number.isSafeInteger(accuracy) || !nonnegativeInteger(strengthUpgrades)) {
    return invalid("invalid-combat-state");
  }

  let responseBonus = 0;
  if (response) {
    const modifier = await strengthFromResponse(response, activation);
    if (modifier.status !== "applied") return modifier;
    responseBonus = modifier.bonus;
  }
  const strength = attack.section.strength + strengthUpgrades + responseBonus;
  if (!nonnegativeInteger(strength)) return invalid("invalid-combat-state");
  return {
    status: "ready", strength, baseStrength: attack.section.strength,
    timelineCost, timeline, criticalDamageBonus: attack.effect.criticalDamageBonus,
  } as const;
}

// The caller supplies a natural d10 face, validated by the fixed-roll resolver
// or drawn from the ten legal faces by the probability calculator.
export function classifyAttackDie(face: number, accuracy: number, criticalFrom = 9) {
  const critical = face >= criticalFrom;
  const hit = critical || (face !== 1 && accuracy >= 4 - face);
  return { face, hit, critical };
}

export function resolveCombatDamage(
  hits: number, hasCritical: boolean, weaponCriticalBonus: number, activeShields: number, hp: number,
) {
  const criticalDamageBonus = hasCritical ? weaponCriticalBonus : 0;
  const damageBeforeShields = hits + criticalDamageBonus;
  const shieldsUsed = Math.min(activeShields, damageBeforeShields);
  const damage = damageBeforeShields - shieldsUsed;
  return {
    criticalDamageBonus, damageBeforeShields, shieldsUsed, activeShieldsRemaining: activeShields - shieldsUsed,
    damage, hpRemaining: Math.max(0, hp - damage),
  };
}

export async function resolveAttack(input: AttackInput) {
  const prepared = await prepareAttack(input);
  if (prepared.status !== "ready") return prepared;
  const { activation, target, position, accuracy, dice, response } = input;
  const { strength, timelineCost, timeline } = prepared;
  if (dice.length !== strength) return invalid("wrong-dice-count");
  const rolls = [];
  for (const face of dice) {
    if (!Number.isInteger(face) || face < 1 || face > 10) return invalid("invalid-d10");
    rolls.push(classifyAttackDie(face, accuracy));
  }
  const hits = rolls.filter(roll => roll.hit).length;
  const criticalHits = rolls.filter(roll => roll.critical).length;
  const damage = resolveCombatDamage(hits, criticalHits > 0, prepared.criticalDamageBonus, target.activeShields, target.hp);

  return {
    status: "resolved",
    timelineCost,
    strength,
    rolls,
    hits,
    misses: rolls.length - hits,
    criticalHits,
    ...damage,
    defeat: damage.hpRemaining === 0
      ? { destination: "reserve", timelinePenalty: 2, victoryPoints: target.victoryPoints }
      : null,
    activation: {
      ...activation,
      timeline,
      primaryUsed: true,
      tacticsUsed: response ? { ...activation.tacticsUsed, [response.player]: true } : activation.tacticsUsed,
    },
    declaredPreconditions: {
      attackerDeployed: activation.deployed,
      targetDeployed: target.deployed,
      enemyTarget: target.enemy,
      position: { ...position },
      accuracy,
      otherEffects: input.otherEffects,
      pull: input.pull,
      targetStatusFree: target.statusFree,
      responseInHand: response?.inHand,
    },
  } as const;
}
