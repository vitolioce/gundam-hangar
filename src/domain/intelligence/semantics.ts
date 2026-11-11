import { z } from "zod";
import printedJson from "../../data/intelligence/printed.json";
import semanticsJson from "../../data/intelligence/semantics.json";
import type { Card } from "../schemas";
import { printedCatalogRevision, printedDataSchema } from "./printed";

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const reference = {
  code: z.string().min(1),
  section: z.strictObject({
    kind: z.enum(["attack", "ability", "tactic"]),
    name: z.string().min(1),
  }),
  catalogSha256: sha256,
  imageSha256: sha256,
  pages: z.array(z.int().min(1).max(53)).min(1),
};
const recordSchema = z.discriminatedUnion("status", [
  z.strictObject({
    ...reference,
    status: z.literal("verified"),
    effect: z.discriminatedUnion("kind", [
      z.strictObject({
        kind: z.literal("attack"),
        criticalDamageBonus: z.int().nonnegative(),
        criticalStatus: z.enum(["Disarm", "Fracture"]).optional(),
        optionalPull: z.literal(true).optional(),
        afterDamageDash: z.literal(true).optional(),
        requiresStatusFreeTarget: z.literal(true).optional(),
      }),
      z.strictObject({
        kind: z.literal("command-strength"), amount: z.int().positive(), duration: z.literal("activation"),
      }),
      z.strictObject({
        kind: z.literal("response-strength"), amount: z.int().positive(), duration: z.literal("attack"),
      }),
    ]),
  }),
  z.strictObject({
    ...reference,
    status: z.literal("pending"),
    reason: z.literal("spatial-resolution"),
    diagram: z.literal("printed-attack-diagram"),
  }),
]);
const semanticsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  rulebook: z.strictObject({
    version: z.literal("1.2"),
    updatedAt: z.literal("2026-11-06"),
    sha256: z.literal("79b4589fe767688122d263ef2d0d51cefd2245aac0bd46214f19f8fce404c288"),
  }),
  records: z.array(recordSchema).min(1),
});

type PrintedData = z.infer<typeof printedDataSchema>;
type SemanticRecord = z.infer<typeof recordSchema>;
type VerifiedEffect = Extract<SemanticRecord, { status: "verified" }>["effect"];

function printedSection(printed: PrintedData, record: SemanticRecord) {
  const card = printed.cards.find(item => item.code === record.code);
  if (!card || card.catalogSha256 !== record.catalogSha256 || card.imageSha256 !== record.imageSha256) {
    throw new Error(`${record.code}: semantic source revision mismatch.`);
  }
  const sections = card.sections.filter(section =>
    section.kind === record.section.kind && section.name === record.section.name,
  );
  if (sections.length !== 1) throw new Error(`${record.code}: missing or ambiguous semantic section.`);
  return sections[0];
}

export function validateSemanticsData(input: unknown, printed: PrintedData) {
  const data = semanticsSchema.parse(input);
  const references = new Set<string>();
  for (const record of data.records) {
    const key = JSON.stringify([record.code, record.section.kind, record.section.name]);
    if (references.has(key)) throw new Error(`${record.code}: duplicate semantic section.`);
    references.add(key);
    const section = printedSection(printed, record);
    const supported = record.status === "pending"
      ? section.kind === "attack" && section.range.kind === "SP" && section.range.diagram === record.diagram
      : matchesPrintedEffect(record.effect, section);
    if (!supported) throw new Error(`${record.code}: semantic effect does not match the printed section.`);
  }
  return data;
}

function matchesPrintedEffect(
  effect: VerifiedEffect,
  section: ReturnType<typeof printedSection>,
) {
  switch (effect.kind) {
    case "attack":
      if (effect.optionalPull && effect.afterDamageDash) return false;
      if ((effect.criticalDamageBonus > 0) === Boolean(effect.criticalStatus)) return false;
      return section.kind === "attack" && section.range.kind === "numeric" &&
        section.criticalBadge && section.energyCost === "absent" &&
        section.windowBadge === (effect.optionalPull ? "Before Attack Roll" : effect.afterDamageDash ? "After Combat Damage" : "absent") &&
        section.criticalWindowBadge === (effect.criticalStatus === "Fracture" ? "After Combat Damage" : "absent");
    case "command-strength":
      return section.kind === "ability" && section.badge === "Command" &&
        typeof section.energyCost === "number" && section.timelineCost === "absent";
    case "response-strength":
      return section.kind === "tactic" && section.badge === "Response" &&
        section.windowBadge === "Before Attack Roll" &&
        section.timelineCost === "absent" && section.energyCost === "absent";
  }
}

const printed = printedDataSchema.parse(printedJson);
const semantics = validateSemanticsData(semanticsJson, printed);

function isUnmodifiedOfficial(card: Card) {
  return card.source.kind === "official" && card.source.verifiedAgainstOfficial === true &&
    !card.locallyEdited && !card.isDemo;
}

export async function listPrintedAttackProfiles(card: Card) {
  if (card.kind !== "unit" || !isUnmodifiedOfficial(card)) return [];
  const data = printed.cards.find(record => record.code === card.code);
  if (!data || await printedCatalogRevision(card) !== data.catalogSha256) return [];
  return data.sections.flatMap(section => {
    if (section.kind !== "attack") return [];
    const record = semantics.records.find(item => item.code === card.code &&
      item.section.kind === "attack" && item.section.name === section.name);
    const effect = record?.status === "verified" && record.effect.kind === "attack" ? { ...record.effect } : undefined;
    return [{ ...section, range: { ...section.range }, effect }];
  });
}

export async function resolveSemanticSection(card: Card, kind: SemanticRecord["section"]["kind"], name: string) {
  if (!isUnmodifiedOfficial(card)) {
    return { status: "unsupported", reason: "unverified-card" } as const;
  }
  const record = semantics.records.find(item =>
    item.code === card.code && item.section.kind === kind && item.section.name === name,
  );
  if (!record) return { status: "unsupported", reason: "unmodeled-section" } as const;
  if (await printedCatalogRevision(card) !== record.catalogSha256) {
    return { status: "unsupported", reason: "catalog-revision-mismatch" } as const;
  }
  const section = printedSection(printed, record);
  if (record.status === "pending") {
    return {
      status: "unsupported", reason: record.reason, diagram: record.diagram, image: card.images?.[0]?.src,
    } as const;
  }
  return { status: "verified", effect: { ...record.effect }, section: structuredClone(section) } as const;
}
