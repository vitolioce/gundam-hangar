import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { z } from "zod";
import type { Card } from "../../src/domain/schemas";

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const codeSchema = z.string().regex(/^DX01-(?:T\d{2}|U\d{2}A?|A01)$/);
const coordinate = z.int().nonnegative();
const manifestSchema = z.strictObject({
  images: z.array(z.strictObject({
    code: codeSchema,
    src: z.string(),
    sourceFile: z.string().regex(/^raw_data\/dx01-tactic-and-unit-cards-[1-9]\.webp$/),
    sourceSha256: sha256,
    crop: z.tuple([coordinate, coordinate, coordinate, coordinate]),
    clockwise: z.union([z.literal(0), z.literal(90)]),
    width: z.int().positive(),
    height: z.int().positive(),
    sha256,
    componentOf: codeSchema.optional(),
    componentName: z.string().min(1).optional(),
    componentText: z.string().min(1).optional(),
  })),
});

const indexed = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `DX01-${prefix}${String(index + 1).padStart(2, "0")}`);
const unitCodes = [...indexed("U", 12), "DX01-U05A", "DX01-U09A", "DX01-U11A"];
const tacticCodes = indexed("T", 36);
const componentCodes = ["DX01-A01", "DX01-U10A"];
const expected = [...unitCodes, ...tacticCodes, ...componentCodes];
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export async function validateDx01(input: unknown, cards: readonly Card[], root: URL) {
  const { images } = manifestSchema.parse(input);
  const byCode = new Map(images.map(item => [item.code, item]));
  if (byCode.size !== images.length || images.length !== expected.length || expected.some(code => !byCode.has(code)))
    throw new Error("DX01: incomplete or duplicate image inventory.");

  const dxCards = cards.filter(card => card.set === "DX01" || card.code?.startsWith("DX01-"));
  if (dxCards.length !== unitCodes.length + tacticCodes.length || new Set(dxCards.map(card => card.code)).size !== dxCards.length)
    throw new Error("DX01: incomplete or duplicate catalog.");
  const rawPresent = await stat(new URL("raw_data/", root)).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return false;
    throw error;
  });
  const sourceHashes = new Map<string, string>();
  for (const image of images) {
    const [left, top, right, bottom] = image.crop;
    const width = right - left, height = bottom - top;
    if (image.src !== `/images/bandai/${image.code.toLowerCase()}.webp` ||
        right > 1080 || bottom > 1527 || width <= 0 || height <= 0 ||
        image.width !== (image.clockwise ? height : width) || image.height !== (image.clockwise ? width : height))
      throw new Error(`${image.code}: invalid image crop or dimensions.`);
    const bytes = await readFile(new URL(`public${image.src}`, root));
    if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP" || digest(bytes) !== image.sha256)
      throw new Error(`${image.code}: invalid or changed crop.`);
    if (rawPresent) {
      if (!sourceHashes.has(image.sourceFile))
        sourceHashes.set(image.sourceFile, digest(await readFile(new URL(image.sourceFile, root))));
      if (sourceHashes.get(image.sourceFile) !== image.sourceSha256)
        throw new Error(`${image.code}: source scan hash mismatch.`);
    }
    if (componentCodes.includes(image.code)) {
      if (!image.componentName || !image.componentText ||
          (image.componentOf && !dxCards.find(card => card.code === image.componentOf)?.images?.some(asset => asset.src === image.src)))
        throw new Error(`${image.code}: incomplete component reference.`);
      continue;
    }
    const card = dxCards.find(card => card.code === image.code);
    const asset = card?.images?.[0];
    if (!card?.name.trim() || card.kind !== (unitCodes.includes(image.code) ? "unit" : "tactics") ||
        card.set !== "DX01" || card.id !== `bandai-${card.kind}-${image.code.toLowerCase()}` ||
        card.source.url !== image.src || asset?.src !== image.src || asset.category !== "local-card-scan" ||
        asset.width !== image.width || asset.height !== image.height)
      throw new Error(`${image.code}: invalid catalog or image reference.`);
    if (card.kind === "unit") {
      const stats = ["HP", "VP", ...(image.code.endsWith("A") ? [] : ["Timeline"])];
      if (stats.some(field => !z.int().positive().safeParse(card.stats[field]).success) ||
          !card.metadata?.["Signature Tag"] || !card.sections?.some(section => section.category === "attack") ||
          card.sections.some(section => !section.text?.trim()))
        throw new Error(`${image.code}: incomplete unit stats or effects.`);
    } else if (!card.text?.trim() || !card.metadata?.Type ||
        (card.metadata["Signature Tag"] && !dxCards.some(unit =>
          unit.kind === "unit" && unit.metadata?.["Signature Tag"] === card.metadata?.["Signature Tag"])))
      throw new Error(`${image.code}: incomplete Tactics text or signature reference.`);
  }
  return {
    unitCount: unitCodes.length, tacticCount: tacticCodes.length,
    images: images.filter(item => !componentCodes.includes(item.code)).map(item => ({
      ...item, pageUrl: item.src, sourceUrl: item.src,
    })),
  };
}
