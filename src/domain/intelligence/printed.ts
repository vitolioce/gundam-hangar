import { z } from "zod";
import type { bandaiImageManifestSchema } from "../bandai-import";
import type { Card } from "../schemas";

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const printedNumber = z.int().nonnegative();
const printedCost = z.union([printedNumber, z.enum(["absent", "not-applicable", "ambiguous"])]);
const timingLabel = z.enum([
  "Before Attack Roll", "After Attack Roll", "After Combat Damage",
]);
const windowBadge = z.union([timingLabel, z.enum(["absent", "ambiguous"])]);
const range = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("numeric"), value: printedNumber }),
  z.strictObject({ kind: z.literal("SP"), diagram: z.literal("printed-attack-diagram") }),
]);
const section = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("attack"),
    name: z.string().min(1),
    timelineCost: printedNumber,
    range,
    strength: printedNumber,
    accuracy: z.int().optional(),
    tacticsBadge: z.literal("Response").optional(),
    energyCost: printedCost,
    windowBadge,
    criticalBadge: z.boolean(),
    criticalWindowBadge: windowBadge,
  }),
  z.strictObject({
    kind: z.literal("ability"),
    name: z.string().min(1),
    badge: z.enum(["Command", "Response", "Ongoing"]),
    timelineCost: printedCost,
    energyCost: printedCost,
    windowBadge,
    quotedWindowBadge: timingLabel.optional(),
  }),
  z.strictObject({
    kind: z.literal("tactic"),
    name: z.string().min(1),
    badge: z.enum(["Command", "Response"]),
    timelineCost: printedCost,
    energyCost: printedCost,
    windowBadge,
  }),
]);

export const printedDataSchema = z.strictObject({
  schemaVersion: z.literal(1),
  cards: z.array(z.strictObject({
    code: z.string().regex(/^[A-Z]{2}\d{2}-[UT]\d{2}$|^DX01-U\d{2}A$/),
    catalogSha256: sha256,
    imageSha256: sha256,
    componentSymbols: z.union([
      z.literal("absent"),
      z.strictObject({
        icons: z.tuple([z.literal("red"), z.literal("blue")]),
        printedQuantity: printedNumber,
        identity: z.enum(["ambiguous", "Space Mines"]),
      }),
    ]),
    sections: z.array(section).min(1),
    absentSections: z.array(z.strictObject({
      kind: z.enum(["attack", "ability"]),
      name: z.string().min(1),
    })).optional(),
  })),
});

type ManifestImages = z.infer<typeof bandaiImageManifestSchema>["images"];

export async function printedCatalogRevision(card: Card): Promise<string> {
  // Canonicalize object keys while retaining the order of printed sections and traits.
  const json = JSON.stringify(card, (_, value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0,
    ));
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function validatePrintedData(
  input: unknown,
  catalog: readonly Card[],
  manifest: readonly ManifestImages[number][],
  imageHashes: ReadonlyMap<string, string>,
) {
  const data = printedDataSchema.parse(input);
  const annotatedCodes = new Set<string>();
  for (const record of data.cards) {
    const { code } = record;
    if (annotatedCodes.has(code)) throw new Error(`${code}: duplicate printed annotation.`);
    annotatedCodes.add(code);

    const matches = catalog.filter(card => card.code?.trim().toUpperCase() === code);
    const [card] = matches;
    if (!card) throw new Error(`${code}: unknown catalog code.`);
    if (matches.length > 1) throw new Error(`${code}: ambiguous catalog code.`);
    if (card.source.kind !== "official" || !card.source.verifiedAgainstOfficial || card.locallyEdited || card.isDemo) {
      throw new Error(`${code}: expected an unmodified official card.`);
    }

    const references = new Set<string>();
    for (const annotation of record.sections) {
      const { kind, name } = annotation;
      const key = `${kind}:${name}`;
      if (references.has(key)) throw new Error(`${code}: duplicate section annotation ${key}.`);
      references.add(key);

      // Bandai's Attack Tactics have a weapon heading in the text instead of sections.
      let count = 0;
      if (card.kind === "unit") {
        count = card.sections?.filter(item => item.category === kind && item.name === name).length ?? 0;
      } else if (kind === "attack" && card.metadata?.Type?.trim().toLowerCase() === (annotation.tacticsBadge ?? "Attack").toLowerCase()) {
        const lines = card.text?.split(/\r?\n/).map(line => line.trim()) ?? [];
        if (lines[0] === name) count = lines.filter(line => line === name).length;
      } else if (kind === "tactic" && card.metadata?.Type?.trim().toLowerCase() === annotation.badge.toLowerCase()) {
        count = Number(card.metadata["Official Name"] === name);
      }
      if (count === 0) throw new Error(`${code}: unknown section ${key}.`);
      if (count > 1) throw new Error(`${code}: ambiguous section ${key}.`);
      if (kind === "attack" && !annotation.criticalBadge && annotation.criticalWindowBadge !== "absent") {
        throw new Error(`${code}: critical window without a critical badge in ${key}.`);
      }
    }

    for (const { kind, name } of record.absentSections ?? []) {
      const key = `${kind}:${name}`;
      if (references.has(key)) throw new Error(`${code}: duplicate section annotation ${key}.`);
      const matches = card.sections?.filter(item => item.category === kind && item.name === name) ?? [];
      if (card.kind !== "unit" || matches.length !== 1) {
        throw new Error(`${code}: missing or ambiguous absent section reference ${key}.`);
      }
      references.add(key);
    }

    if (await printedCatalogRevision(card) !== record.catalogSha256) {
      throw new Error(`${code}: catalog revision mismatch.`);
    }
    if (references.size !== (card.kind === "unit" ? card.sections?.length : 1)) {
      throw new Error(`${code}: incomplete printed section review.`);
    }
    const imageRecords = manifest.filter(item => item.code === code);
    const [original] = imageRecords;
    const images = card.images?.filter(image => image.category === "official-bandai" ||
      (image.category === "local-card-scan" && image.src === card.source.url)) ?? [];
    const [image] = images;
    if (imageRecords.length !== 1 || images.length !== 1 || !original || !image ||
      original.pageUrl !== card.source.url || original.src !== image.src ||
      original.sourceUrl !== image.sourceUrl || original.width !== image.width || original.height !== image.height) {
      throw new Error(`${code}: missing, ambiguous, or mismatched official image reference.`);
    }
    if (record.imageSha256 !== original.sha256 || imageHashes.get(image.src) !== original.sha256) {
      throw new Error(`${code}: image SHA-256 mismatch.`);
    }
  }
  return data;
}
