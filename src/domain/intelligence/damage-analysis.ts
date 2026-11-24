import { t } from "../../i18n";
import { z } from "zod";
import analysisJson from "../../data/intelligence/damage-analysis.json";
import printedJson from "../../data/intelligence/printed.json";
import type { Card } from "../schemas";
import { printedDataSchema } from "./printed";
import { listPrintedAttackProfiles, resolveSemanticSection } from "./semantics";
import { computeDamageDistribution, type CriticalDamage } from "./probabilities";

const counter = z.int().nonnegative();
const modifierKeys = z.enum([
  "aerialRws", "deltaSpeed", "coordinatedPayload", "firingLine", "alaya",
  "exploitWeakness", "checkmate", "fightToEnd", "fullPower", "frenziedCharge", "permetBurst",
  "dxHighVp", "dxEntrenched", "dxArmEnergy", "dxCarrierTarget",
]);
const weaponSchema = z.strictObject({
  name: z.string().min(1),
  critical: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("fixed"), amount: counter }),
    z.strictObject({ kind: z.literal("per-critical"), amount: z.int().positive(), cap: z.int().positive() }),
    z.strictObject({ kind: z.literal("extra-dice"), dice: z.int().positive().max(2) }),
    z.strictObject({ kind: z.literal("counter"), input: z.enum(["shieldUpgrades", "allUpgrades"]), cap: z.int().positive() }),
  ]).optional(),
  criticalFrom: z.literal(7).optional(),
  stripShields: z.literal(true).optional(),
  multiTarget: z.literal(true).optional(),
  modifiers: z.array(modifierKeys).optional(),
  tactical: z.array(z.string().min(1)).optional(),
  missing: z.array(z.string().min(1)).min(1).optional(),
});
const analysisSchema = z.strictObject({
  schemaVersion: z.literal(1),
  rulebookVersion: z.literal("1.2"),
  rulebookPages: z.array(z.int().min(1).max(53)).min(1),
  cards: z.array(z.strictObject({
    code: z.string(),
    catalogSha256: z.string(),
    imageSha256: z.string(),
    weapons: z.array(weaponSchema).min(1),
    tactical: z.array(z.string().min(1)).optional(),
  })),
});

export function validateDamageAnalysisData(input: unknown, printed: z.infer<typeof printedDataSchema>) {
  const data = analysisSchema.parse(input);
  const required = printed.cards.filter(card => card.code.includes("-U") ||
    (card.code.startsWith("DX01-T") && card.sections.some(section => section.kind === "attack")));
  const codes = new Set<string>();
  for (const card of data.cards) {
    const source = required.find(unit => unit.code === card.code);
    if (!source || source.catalogSha256 !== card.catalogSha256 || source.imageSha256 !== card.imageSha256) {
      throw new Error(t("damage-analysis.p0.damage.analysis.source.revision.mismatch", { p0: card.code }));
    }
    if (codes.has(card.code)) throw new Error(t("damage-analysis.p0.duplicate.damage.analysis.card", { p0: card.code }));
    codes.add(card.code);
    const attacks = source.sections.filter(section => section.kind === "attack");
    const names = new Set(card.weapons.map(weapon => weapon.name));
    if (names.size !== card.weapons.length || names.size !== attacks.length ||
      attacks.some(attack => !names.has(attack.name))) throw new Error(t("damage-analysis.p0.invalid.damage.analysis.weapon.coverage", { p0: card.code }));
  }
  if (codes.size !== required.length) throw new Error("Incomplete damage analysis coverage.");
  return data;
}

const analysis = validateDamageAnalysisData(analysisJson, printedDataSchema.parse(printedJson));

export async function listDamageWeapons(card: Card) {
  const profiles = await listPrintedAttackProfiles(card);
  const entry = analysis.cards.find(unit => unit.code === card.code);
  if (!entry) return [];
  return profiles.map(weapon => ({
    ...weapon,
    rules: structuredClone(entry.weapons.find(rule => rule.name === weapon.name)!),
    unitNotes: entry.tactical ?? [],
  }));
}

type Modifier = z.infer<typeof modifierKeys>;
export type DamageFieldId = Exclude<Modifier, "permetBurst"> | "shieldUpgrades" | "allUpgrades";
type Field = { id: DamageFieldId; label: string; choices?: string[]; max: number };
const fields: Record<DamageFieldId, Omit<Field, "id">> = {
  aerialRws: { label: "Allied RWS adjacent to the target (+1 Strength each)", max: 99 },
  deltaSpeed: { label: "Attacker’s Speed Upgrades (+1 Strength each)", max: 99 },
  coordinatedPayload: { label: "Coordinated Payload · other allies within Range 3 (+2 Strength each, Energy 1)", max: 99 },
  firingLine: { label: "Firing Line", choices: ["Unit moved", "Unit did not move (+1 Accuracy, +1 Strength)"], max: 1 },
  alaya: { label: "Alaya-Vijnana Type E System", choices: ["Inactive", "Resolved this activation (+1 Strength, controls 2+ objectives)"], max: 1 },
  exploitWeakness: { label: "Exploit Weakness", choices: ["Target has no status", "Target has a status other than Fracture (+2 Strength)"], max: 1 },
  checkmate: { label: "Checkmate (Energy 1)", choices: ["Inactive", "+2 Accuracy, no active Shield destroyed", "+2 Accuracy, destroy 1 active Shield"], max: 2 },
  fightToEnd: { label: "Fight to the End · damage on attacker", choices: ["0–5 damage", "6–11 damage (+1 Strength)", "12+ damage (+2 Strength)"], max: 2 },
  fullPower: { label: "Full Power (Energy 1)", choices: ["Inactive", "Used this activation (+3 Strength)"], max: 1 },
  frenziedCharge: { label: "Frenzied Charge · Garrisons rescued if used (Energy 1, +1 Strength each)", max: 99 },
  shieldUpgrades: { label: "Attacker’s Shield Upgrades (+1 damage on a critical per Upgrade, max +4)", max: 99 },
  allUpgrades: { label: "Attacker’s total Upgrades (+1 damage on a critical per Upgrade, max +4)", max: 99 },
  dxHighVp: { label: "Hyper Bazooka target", choices: ["Worth less than 9 VP", "Worth 9 VP or more (+3 Strength)"], max: 1 },
  dxEntrenched: { label: "Entrenched", choices: ["Away from Objectives", "On or adjacent to an Objective (+2 Strength)"], max: 1 },
  dxArmEnergy: { label: "Arm Mega Particle Cannon", choices: ["No Energy spent", "Spend Energy 1 before the roll (+2 Strength)"], max: 1 },
  dxCarrierTarget: { label: "Twin Mega Particle Gun target", choices: ["Other target", "Carrier (+3 Strength)"], max: 1 },
};

export type DamageWeapon = Awaited<ReturnType<typeof listDamageWeapons>>[number];
export type AfterRoll = "none" | "permetBurst" | "inspiringPresence";

export function damageModifierFields(weapon: DamageWeapon): Field[] {
  const ids = (weapon.rules.modifiers ?? []).filter(id => id !== "permetBurst");
  const applicable: DamageFieldId[] = [...ids];
  if (weapon.rules.critical?.kind === "counter") applicable.push(weapon.rules.critical.input);
  return applicable.map(id => ({ id, ...fields[id] }));
}

export interface DamageScenario {
  accuracy: number;
  activeShields: number;
  hp?: number;
}

export interface DamageSetup {
  strengthUpgrades: number;
  values: Partial<Record<DamageFieldId, number>>;
  afterRoll: AfterRoll;
  limiter?: Card;
  inspiring?: Card;
}

export async function damageOptionCards(cards: readonly Card[]) {
  const limiter = cards.find(card => card.code === "ST01-T16" && !card.locallyEdited);
  const response = limiter && await resolveSemanticSection(limiter, "tactic", "Limiter Release");
  const inspiring = cards.find(card => card.code === "PA01-U01" && !card.locallyEdited);
  return {
    limiter: response?.status === "verified" && response.effect.kind === "response-strength" ? limiter : undefined,
    inspiring: inspiring && (await listDamageWeapons(inspiring)).length ? inspiring : undefined,
  };
}

export async function analyzeWeaponDamage(card: Card, name: string, scenario: DamageScenario, setup: DamageSetup) {
  const weapon = (await listDamageWeapons(card)).find(item => item.name === name);
  if (!weapon) return { status: "unsupported", reason: "Unverified card or weapon revision." } as const;
  const { accuracy, activeShields, hp } = scenario;
  if (!Number.isSafeInteger(accuracy) || !counter.safeParse(activeShields).success ||
    (hp !== undefined && (!counter.safeParse(hp).success || hp === 0)) ||
    !counter.safeParse(setup.strengthUpgrades).success) {
    return { status: "invalid", reason: "Enter valid whole numbers for Accuracy, Shields, HP and Strength Upgrades." } as const;
  }
  const value = (id: DamageFieldId) => setup.values[id] ?? 0;
  const allowed = damageModifierFields(weapon);
  if (Object.entries(setup.values).some(([id, count]) => !allowed.some(field =>
    field.id === id && counter.safeParse(count).success && count! <= field.max,
  ))) return { status: "invalid", reason: "Enter a valid value for each applicable modifier." } as const;

  let limiterBonus = 0;
  if (setup.limiter) {
    if (card.kind === "tactics")
      return { status: "invalid", reason: "A Tactics attack already uses the Tactics play for the activation." } as const;
    const response = await resolveSemanticSection(setup.limiter, "tactic", "Limiter Release");
    if (response.status !== "verified" || response.effect.kind !== "response-strength") {
      return { status: "unsupported", reason: "Limiter Release revision could not be verified." } as const;
    }
    limiterBonus = response.effect.amount;
  }

  let afterRoll: "set-critical" | "reroll-three-misses" | undefined;
  if (setup.afterRoll === "permetBurst") {
    if (!weapon.rules.modifiers?.includes("permetBurst")) {
      return { status: "invalid", reason: "Permet Burst is unavailable for this weapon." } as const;
    }
    afterRoll = "set-critical";
  } else if (setup.afterRoll === "inspiringPresence") {
    if (!setup.inspiring || setup.inspiring.code !== "PA01-U01" || card.code === setup.inspiring.code ||
      !(await listDamageWeapons(setup.inspiring)).length) {
      return { status: "invalid", reason: "Inspiring Presence requires another verified Elite Mobile Suit." } as const;
    }
    afterRoll = "reroll-three-misses";
  }

  const strength = weapon.strength + setup.strengthUpgrades + limiterBonus +
    value("aerialRws") + value("deltaSpeed") + 2 * value("coordinatedPayload") + value("firingLine") +
    value("alaya") + 2 * value("exploitWeakness") + value("fightToEnd") + 3 * value("fullPower") + value("frenziedCharge") +
    3 * value("dxHighVp") + 2 * value("dxEntrenched") + 2 * value("dxArmEnergy") + 3 * value("dxCarrierTarget");
  const effectiveAccuracy = accuracy + (weapon.accuracy ?? 0) + value("firingLine") + (value("checkmate") ? 2 : 0);
  if (strength > 40 || !Number.isSafeInteger(effectiveAccuracy)) {
    return { status: "invalid", reason: "This calculator supports up to 40 starting dice and safe integer Accuracy." } as const;
  }
  if (value("checkmate") === 2 && activeShields === 0) {
    return { status: "invalid", reason: "Enter an active Shield for Checkmate to destroy." } as const;
  }
  const shields = weapon.rules.stripShields ? 0 : activeShields - Number(value("checkmate") === 2);
  const criticalRule = weapon.rules.critical;
  const critical: CriticalDamage = criticalRule?.kind === "counter"
    ? { kind: "fixed", amount: Math.min(criticalRule.cap, value(criticalRule.input)) }
    : criticalRule ?? { kind: "fixed", amount: weapon.effect?.criticalDamageBonus ?? 0 };
  const result = computeDamageDistribution({
    strength, accuracy: effectiveAccuracy, criticalFrom: weapon.rules.criticalFrom,
    critical, afterRoll, activeShields: shields, hp,
  });
  return {
    status: "calculated", ...result, strength, accuracy: effectiveAccuracy, shields,
    timelineCost: weapon.timelineCost,
  } as const;
}
