import { z } from "zod";
import type { Build, Card } from "./schemas";
import { GAME } from "./schemas";
import { gamePhases } from "./rules";

export const sideSchema = z.enum(["me", "opponent"]);
export type Side = z.infer<typeof sideSchema>;
export const sideName = (side: Side) => (side === "me" ? "You" : "Opponent");
export const otherSide = (side: Side): Side =>
  side === "me" ? "opponent" : "me";
export const statusNames = {
  disarm: "Disarm",
  fracture: "Fracture",
  slow: "Slow",
} as const;
const counter = z.number().int().min(0).max(9999);
const unitSchema = z
  .object({
    id: z.string().min(1).max(160),
    cardId: z.string().min(1).max(160),
    name: z.string().min(1).max(240),
    code: z.string().nullable(),
    side: sideSchema,
    maxHp: z.number().int().min(1).max(9999),
    hp: counter,
    vp: counter,
    startingTl: z.number().int().min(1).max(10),
    nextTick: z.number().int().min(1).max(100000),
    order: z.number().int().min(0).max(1000000),
    deployed: z.boolean(),
    energy: counter,
    upgrades: z
      .object({ shield: counter, speed: counter, strength: counter })
      .strict(),
    shieldReady: counter,
    statuses: z
      .array(z.enum(["disarm", "fracture", "slow"]))
      .max(3)
      .refine((values) => new Set(values).size === values.length),
  })
  .strict()
  .refine(
    (unit) => unit.hp <= unit.maxHp && unit.shieldReady <= unit.upgrades.shield,
    "Invalid unit counters.",
  );
const logSchema = z
  .object({
    id: z.string(),
    at: z.iso.datetime(),
    message: z.string().max(1000),
  })
  .strict();
export const matchSchema = z
  .object({
    id: z.string().min(1).max(160),
    name: z.string().trim().min(1).max(160),
    scenario: z.string().max(200),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    finished: z.boolean(),
    closedAt: z.iso.datetime().optional(),
    phases: z.number().int().min(2).max(100),
    phase: z.number().int().min(1).max(100),
    round: z.number().int().min(1).max(10),
    squadId: z.string(),
    squadName: z.string(),
    opponentSquadName: z.string().nullable(),
    scores: z
      .object({
        me: z.number().int().min(0).max(999999),
        opponent: z.number().int().min(0).max(999999),
      })
      .strict(),
    firstPlayer: sideSchema.nullable(),
    lastActor: sideSchema.nullable(),
    activationCount: z.number().int().nonnegative(),
    active: z
      .object({ unitId: z.string(), spent: counter, primary: z.boolean() })
      .strict()
      .nullable(),
    units: z.array(unitSchema).min(1).max(100),
    tactics: z
      .array(
        z
          .object({
            cardId: z.string(),
            name: z.string(),
            code: z.string().nullable(),
            quantity: z.number().int().min(1).max(9999),
            used: z.boolean(),
          })
          .strict(),
      )
      .max(1000),
    deckName: z.string().nullable(),
    notes: z.string().max(10000),
    log: z.array(logSchema).max(80),
  })
  .strict()
  .superRefine((match, ctx) => {
    if (
      match.phase > match.phases ||
      new Set(match.units.map((unit) => unit.id)).size !== match.units.length ||
      new Set(match.tactics.map((card) => card.cardId)).size !==
        match.tactics.length ||
      match.units.some(
        (unit) => unit.nextTick < (match.phase - 1) * 10 + match.round,
      ) ||
      !match.units.some((unit) => unit.side === "me") ||
      (match.active &&
        !match.units.some((unit) => unit.id === match.active!.unitId)) ||
      (match.finished && match.active) ||
      (match.closedAt && !match.finished)
    )
      ctx.addIssue({ code: "custom", message: "Invalid match state." });
  });
export type Match = z.infer<typeof matchSchema>;
export type MatchUnit = Match["units"][number];
export const matchFileSchema = z
  .object({
    schemaVersion: z.literal(1),
    game: z.literal(GAME),
    match: matchSchema,
  })
  .strict();
export const matchStoreSchema = matchFileSchema
  .extend({ undo: z.array(matchSchema).max(20) })
  .strict()
  .refine(
    (store) => !store.match.closedAt || store.undo.length === 0,
    "Closed matches cannot contain editable Undo history.",
  );
export type MatchStore = z.infer<typeof matchStoreSchema>;
export const MAX_MATCH_BYTES = 2_000_000;
export function matchFile(match: Match) {
  return matchFileSchema.parse({ schemaVersion: 1, game: GAME, match });
}
export function parseMatchFile(raw: string): Match {
  if (new TextEncoder().encode(raw).length > MAX_MATCH_BYTES)
    throw new Error("Match file too large: maximum 2 MB.");
  try {
    return matchFileSchema.parse(JSON.parse(raw)).match;
  } catch {
    throw new Error(
      "Invalid HANGAR match file. Your saved match has not been changed.",
    );
  }
}
export function tickAt(phase: number, round: number) {
  return (phase - 1) * 10 + round;
}
export function positionAt(tick: number) {
  return {
    phase: Math.floor((tick - 1) / 10) + 1,
    round: ((tick - 1) % 10) + 1,
  };
}
export const currentTick = (match: Match) => tickAt(match.phase, match.round);
export const phaseEndTick = (match: Match) => match.phase * 10;
const bottomOrder = (match: Match) =>
  Math.max(...match.units.map((unit) => unit.order)) + 1;
function stat(card: Card, key: string) {
  if (card.kind !== "unit") return NaN;
  const value = card.stats[key];
  return value === null || value === undefined || String(value).trim() === ""
    ? NaN
    : Number(value);
}
function roster(build: Build, cards: Card[], side: Side): MatchUnit[] {
  if (build.kind !== "squad" || !build.entries.length)
    throw new Error("Choose a squad containing units.");
  if (build.entries.reduce((sum, entry) => sum + entry.quantity, 0) > 50)
    throw new Error("The companion supports up to 50 unit tokens per player.");
  return build.entries
    .flatMap((entry) => {
      const card = cards.find((card) => card.id === entry.cardId);
      if (card?.kind !== "unit")
        throw new Error(
          `Unit unavailable: ${entry.cardId}. Restore its catalog data before starting.`,
        );
      const hp = stat(card, "HP"),
        vp = stat(card, "VP"),
        tl = stat(card, "Timeline");
      if (
        !Number.isInteger(hp) ||
        hp < 1 ||
        hp > 9999 ||
        !Number.isInteger(vp) ||
        vp < 0 ||
        vp > 9999 ||
        !Number.isInteger(tl) ||
        tl < 1 ||
        tl > 10
      )
        throw new Error(
          `${card.name}: valid HP, VP, and starting Timeline (1–10) are required. Missing values are not treated as zero.`,
        );
      return Array.from({ length: entry.quantity }, (_, i) => ({
        id: crypto.randomUUID(),
        cardId: card.id,
        name: entry.quantity > 1 ? `${card.name} #${i + 1}` : card.name,
        code: card.code,
        side,
        maxHp: hp,
        hp,
        vp,
        startingTl: tl,
        nextTick: tl,
        order: 0,
        deployed: false,
        energy: 0,
        upgrades: { shield: 0, speed: 0, strength: 0 },
        shieldReady: 0,
        statuses: [],
      }));
    })
    .map((unit, index) => ({ ...unit, order: index }));
}
export function createMatch(
  squad: Build,
  cards: Card[],
  options: {
    opponent?: Build;
    deck?: Build;
    name?: string;
    firstPlayer?: Side | null;
    phases?: number;
  } = {},
): Match {
  const now = new Date().toISOString();
  if (
    options.deck &&
    (options.deck.kind !== "deck" || options.deck.squadId !== squad.id)
  )
    throw new Error("The selected tactics deck must belong to your squad.");
  return matchSchema.parse({
    id: crypto.randomUUID(),
    name: options.name?.trim() || `${squad.name} — Battle`,
    scenario: squad.scenario?.name ?? "",
    createdAt: now,
    updatedAt: now,
    finished: false,
    phases: options.phases ?? gamePhases(squad),
    phase: 1,
    round: 1,
    squadId: squad.id,
    squadName: squad.name,
    opponentSquadName: options.opponent?.name ?? null,
    scores: { me: 0, opponent: 0 },
    firstPlayer: options.firstPlayer ?? null,
    lastActor: null,
    activationCount: 0,
    active: null,
    units: [
      ...roster(squad, cards, "me"),
      ...(options.opponent ? roster(options.opponent, cards, "opponent") : []),
    ],
    tactics: (options.deck?.entries ?? []).map((entry) => {
      const card = cards.find((card) => card.id === entry.cardId);
      return {
        cardId: entry.cardId,
        name: card?.name ?? entry.cardId,
        code: card?.code ?? null,
        quantity: entry.quantity,
        used: false,
      };
    }),
    deckName: options.deck?.name ?? null,
    notes: "",
    log: [
      {
        id: crypto.randomUUID(),
        at: now,
        message:
          "Match started. Deploy from Reserve on each unit’s first activation. Draw three tactics cards (Core Rulebook pp. 8–13).",
      },
    ],
  });
}
export function resetMatch(original: Match): Match {
  const next = structuredClone(original);
  const now = new Date().toISOString();
  delete next.closedAt;
  Object.assign(next, {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    finished: false,
    phase: 1,
    round: 1,
    scores: { me: 0, opponent: 0 },
    firstPlayer: null,
    lastActor: null,
    activationCount: 0,
    active: null,
    notes: "",
  });
  next.units = next.units.map((unit, index) => ({
    ...unit,
    hp: unit.maxHp,
    nextTick: unit.startingTl,
    order: index,
    deployed: false,
    energy: 0,
    upgrades: { shield: 0, speed: 0, strength: 0 },
    shieldReady: 0,
    statuses: [],
  }));
  next.tactics = next.tactics.map((card) => ({ ...card, used: false }));
  next.log = [
    {
      id: crypto.randomUUID(),
      at: now,
      message:
        "Match reset: same squads, deck and scenario; phase 1, round 1, zero VP, starting Timeline, full HP, Reserve, no Energy/Upgrades/statuses. Draw three tactics cards.",
    },
  ];
  return matchSchema.parse(next);
}
export function closeMatch(
  original: Match,
  lastActor: Side | null = original.lastActor,
): Match {
  if (original.closedAt) throw new Error("This match is already closed.");
  const next = structuredClone(original);
  const now = new Date().toISOString();
  next.finished = true;
  next.closedAt = now;
  next.updatedAt = now;
  next.active = null;
  next.lastActor = lastActor;
  next.log = [
    ...next.log,
    {
      id: crypto.randomUUID(),
      at: now,
      message: `Match permanently closed at ${next.scores.me}–${next.scores.opponent} VP. No additional points or TL costs applied. Result is read-only; export remains available.`,
    },
  ].slice(-80);
  return matchSchema.parse(next);
}
export function dueUnits(match: Match): MatchUnit[] {
  return match.units
    .filter((unit) => unit.nextTick === currentTick(match))
    .sort((a, b) => a.order - b.order);
}
export function actingSide(match: Match): Side | null {
  const sides = [...new Set(dueUnits(match).map((unit) => unit.side))];
  if (sides.length === 1) return sides[0];
  if (sides.length === 2)
    return match.lastActor ? otherSide(match.lastActor) : match.firstPlayer;
  return null;
}
export function startIssue(match: Match, unit: MatchUnit): string | undefined {
  if (match.finished) return "This match has finished.";
  if (match.active) return "Finish the current activation first.";
  if (unit.nextTick !== currentTick(match))
    return "This token is not in the current round.";
  if (unit.hp === 0)
    return "Confirm this unit’s defeat before its next activation.";
  if (
    dueUnits(match).find((candidate) => candidate.side === unit.side)?.id !==
    unit.id
  )
    return "Activate the top token in your stack first.";
  const side = actingSide(match);
  if (!side)
    return "Both players are tied: roll at the table and select who acts first.";
  if (side !== unit.side)
    return "Alternate players: the player who acted most recently acts last.";
  return undefined;
}
export function canEndPhase(match: Match) {
  return (
    !match.finished &&
    !match.active &&
    !match.units.some((unit) => unit.nextTick <= phaseEndTick(match))
  );
}
export function matchResult(match: Match): Side | "unresolved" {
  return match.scores.me === match.scores.opponent
    ? (match.lastActor ?? "unresolved")
    : match.scores.me > match.scores.opponent
      ? "me"
      : "opponent";
}
export type MatchAction =
  | { type: "start"; unitId: string }
  | {
      type: "primary";
      kind: "attack" | "dash" | "energize" | "rescue";
      cost?: number;
    }
  | { type: "cost"; amount: number }
  | { type: "finishActivation" }
  | { type: "advanceRound" }
  | { type: "endPhase"; me: number; opponent: number; lastActor: Side | null }
  | { type: "score"; side: Side; amount: number; reason: string }
  | {
      type: "unitCounter";
      unitId: string;
      field: "hp" | "energy" | "shield" | "shieldReady" | "speed" | "strength";
      value: number;
    }
  | { type: "status"; unitId: string; status: keyof typeof statusNames }
  | { type: "defeat"; unitId: string }
  | { type: "deployment"; unitId: string; deployed: boolean }
  | { type: "correctTimeline"; unitId: string; phase: number; round: number }
  | { type: "stackUp"; unitId: string }
  | { type: "firstPlayer"; side: Side | null }
  | { type: "opponentActed" }
  | { type: "tactic"; cardId: string }
  | { type: "notes"; text: string };
function integer(value: number, min = 0, max = 9999) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`Enter a whole number from ${min} to ${max}.`);
  return value;
}
// Verified against Core Rulebook v1.0 pp. 9–14, 28–29, 33–37, 43–45.
export function applyMatchAction(original: Match, action: MatchAction): Match {
  if (original.closedAt)
    throw new Error(
      "This match is closed and read-only. Reset match to start a new game with the same setup.",
    );
  if (original.finished && action.type !== "notes")
    throw new Error(
      "This match has finished. Undo the last action to correct it.",
    );
  const next = structuredClone(original);
  let message = "";
  const unitById = (id: string) => {
    const unit = next.units.find((unit) => unit.id === id);
    if (!unit) throw new Error("Unit token not found.");
    return unit;
  };
  const activeUnit = () => {
    if (!next.active) throw new Error("Start an activation first.");
    return unitById(next.active.unitId);
  };
  const score = (side: Side, amount: number) => {
    integer(amount, -9999);
    integer(next.scores[side] + amount, 0, 999999);
    next.scores[side] += amount;
  };
  const pay = (unit: MatchUnit, amount: number) => {
    integer(amount, 0, 100);
    unit.nextTick += amount;
    if (amount > 0) unit.order = bottomOrder(next);
    if (next.active?.unitId === unit.id) next.active.spent += amount;
  };
  switch (action.type) {
    case "start": {
      const unit = unitById(action.unitId);
      const issue = startIssue(next, unit);
      if (issue) throw new Error(issue);
      unit.deployed = true;
      unit.shieldReady = unit.upgrades.shield;
      next.active = { unitId: unit.id, spent: 0, primary: false };
      next.lastActor = unit.side;
      next.activationCount++;
      message = `${sideName(unit.side)}: ${unit.name} activates; deploy if in Reserve and reactivate Shields.`;
      break;
    }
    case "primary": {
      const unit = activeUnit();
      if (next.active!.primary)
        throw new Error(
          "A primary action has already been recorded. Use extra TL for additional actions.",
        );
      const cost = integer(
        action.cost ?? (action.kind === "attack" ? NaN : 2),
        1,
        100,
      );
      pay(unit, cost);
      next.active!.primary = true;
      if (action.kind === "energize") unit.energy++;
      if (action.kind === "rescue") score(unit.side, 2);
      message = `${unit.name}: ${action.kind} (+${cost} TL)${action.kind === "energize" ? "; +1 Energy" : action.kind === "rescue" ? "; +2 VP for rescuing a Garrison" : ""}.`;
      break;
    }
    case "cost": {
      const unit = activeUnit();
      pay(unit, action.amount);
      message = `${unit.name}: additional action/ability, +${action.amount} TL. Resolve its effects at the table.`;
      break;
    }
    case "finishActivation": {
      const unit = activeUnit();
      if (!next.active!.primary)
        throw new Error(
          "Record the required primary action before ending the activation.",
        );
      message = `${unit.name} ends its activation (${next.active!.spent} TL paid); next token: phase ${positionAt(unit.nextTick).phase}, round ${positionAt(unit.nextTick).round}. Check Objectives now.`;
      next.active = null;
      break;
    }
    case "advanceRound": {
      if (next.active || dueUnits(next).length)
        throw new Error("Resolve every token in the current round first.");
      const future = next.units
        .filter(
          (unit) =>
            unit.nextTick > currentTick(next) &&
            unit.nextTick <= phaseEndTick(next),
        )
        .map((unit) => unit.nextTick);
      if (!future.length)
        throw new Error(
          "No more tokens in this phase. Resolve the phase-end Objectives.",
        );
      next.round = positionAt(Math.min(...future)).round;
      message = `Advance to phase ${next.phase}, round ${next.round}; empty rounds skipped.`;
      break;
    }
    case "endPhase": {
      if (!canEndPhase(next))
        throw new Error("Resolve all tokens in this phase before ending it.");
      integer(action.me);
      integer(action.opponent);
      score("me", action.me);
      score("opponent", action.opponent);
      if (action.lastActor) next.lastActor = action.lastActor;
      const phase = next.phase;
      if (phase === next.phases) {
        next.finished = true;
        message = `Match finished. Phase-end scoring: you +${action.me}, opponent +${action.opponent}. Final VP ${next.scores.me}–${next.scores.opponent}. Ties go to the last player to act.`;
      } else {
        next.phase++;
        next.round = 1;
        message = `Phase ${phase} ends: you +${action.me}, opponent +${action.opponent} VP. Begin phase ${next.phase}; Timeline tokens keep their positions.${phase === 1 ? " Draw three new tactics cards." : " Follow the scenario’s draw instructions."}`;
      }
      break;
    }
    case "score":
      score(action.side, integer(action.amount, -9999));
      message = `${sideName(action.side)}: ${action.amount >= 0 ? "+" : ""}${action.amount} VP — ${action.reason.trim() || "Manual score correction"}.`;
      break;
    case "unitCounter": {
      const unit = unitById(action.unitId);
      integer(action.value);
      if (action.field === "hp") {
        if (action.value > unit.maxHp)
          throw new Error("HP cannot exceed the unit’s maximum.");
        unit.hp = action.value;
      } else if (action.field === "energy") unit.energy = action.value;
      else if (action.field === "shieldReady") {
        if (action.value > unit.upgrades.shield)
          throw new Error("Active Shields cannot exceed Shield upgrades.");
        unit.shieldReady = action.value;
      } else {
        unit.upgrades[action.field] = action.value;
        if (action.field === "shield")
          unit.shieldReady = Math.min(unit.shieldReady, action.value);
      }
      message = `${unit.name}: ${action.field} set to ${action.value}.`;
      break;
    }
    case "status": {
      const unit = unitById(action.unitId);
      if (!unit.deployed)
        throw new Error("Units in Reserve cannot gain status effects.");
      unit.statuses = unit.statuses.includes(action.status)
        ? unit.statuses.filter((status) => status !== action.status)
        : [...unit.statuses, action.status];
      message = `${unit.name}: ${statusNames[action.status]} ${unit.statuses.includes(action.status) ? "applied" : "removed"}.`;
      break;
    }
    case "defeat": {
      const unit = unitById(action.unitId);
      if (!unit.deployed || unit.hp !== 0)
        throw new Error(
          "Set a deployed unit to 0 HP, then confirm its defeat once.",
        );
      score(otherSide(unit.side), unit.vp);
      pay(unit, 2);
      unit.hp = unit.maxHp;
      unit.statuses = [];
      unit.deployed = false;
      if (next.active?.unitId === unit.id) next.active = null;
      message = `${unit.name} defeated: ${sideName(otherSide(unit.side))} +${unit.vp} VP, +2 TL penalty, return to Reserve, reset HP and statuses; keep Energy and Upgrades.`;
      break;
    }
    case "deployment": {
      const unit = unitById(action.unitId);
      unit.deployed = action.deployed;
      message = `Manual deployment correction: ${unit.name} ${action.deployed ? "on the battlefield" : "in Reserve"}. No VP or TL awarded; resolve deployment exceptions/card effects at the table.`;
      break;
    }
    case "correctTimeline": {
      if (next.active)
        throw new Error(
          "Finish the current activation before correcting a token.",
        );
      integer(action.phase, 1, 100);
      integer(action.round, 1, 10);
      const tick = tickAt(action.phase, action.round);
      if (tick < currentTick(next))
        throw new Error(
          "A token cannot be moved into a past round. Use Undo for earlier corrections.",
        );
      const unit = unitById(action.unitId);
      unit.nextTick = tick;
      unit.order = bottomOrder(next);
      message = `Manual Timeline correction: ${unit.name} → phase ${action.phase}, round ${action.round}.`;
      break;
    }
    case "stackUp": {
      if (next.activationCount)
        throw new Error(
          "Initial stacks can only be reordered before the first activation.",
        );
      const unit = unitById(action.unitId);
      const previous = next.units
        .filter(
          (other) =>
            other.side === unit.side &&
            other.nextTick === unit.nextTick &&
            other.order < unit.order,
        )
        .sort((a, b) => b.order - a.order)[0];
      if (previous) {
        [unit.order, previous.order] = [previous.order, unit.order];
        message = `Initial stack: ${unit.name} before ${previous.name}.`;
      } else throw new Error("This token is already at the top of its stack.");
      break;
    }
    case "firstPlayer":
      if (next.activationCount)
        throw new Error(
          "First-player selection is only available before the first activation.",
        );
      next.firstPlayer = action.side;
      message = action.side
        ? `${sideName(action.side)} won the opening tie roll.`
        : "Opening tie roll not yet resolved.";
      break;
    case "opponentActed":
      if (next.active) throw new Error("Finish the current activation first.");
      if (next.units.some((unit) => unit.side === "opponent"))
        throw new Error("Activate the opponent’s tracked token instead.");
      next.lastActor = "opponent";
      message =
        "Opponent activation recorded manually (opponent tokens not tracked).";
      break;
    case "tactic": {
      const tactic = next.tactics.find((card) => card.cardId === action.cardId);
      if (!tactic) throw new Error("Tactics card not found.");
      tactic.used = !tactic.used;
      message = `${tactic.name}: ${tactic.used ? "marked used" : "returned to available (manual correction)"}.`;
      break;
    }
    case "notes":
      next.notes = action.text;
      break;
  }
  const now = new Date().toISOString();
  next.updatedAt = now;
  if (message)
    next.log = [
      ...next.log,
      { id: crypto.randomUUID(), at: now, message },
    ].slice(-80);
  return matchSchema.parse(next);
}
