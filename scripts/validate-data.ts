import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import imageManifest from "../data-sources/bandai-images-2026-10-29.json";
import { bandaiImageManifestSchema } from "../src/domain/bandai-import";
import { cards } from "../src/domain/catalog";
import { validatePrintedData } from "../src/domain/intelligence/printed";
import { validateSemanticsData } from "../src/domain/intelligence/semantics";
import { validateDamageAnalysisData } from "../src/domain/intelligence/damage-analysis";
import { validateSynergyData } from "../src/domain/intelligence/synergies";
import { siteUpdateSchema } from "../src/domain/site-update";
import colors from "../src/data/faction-colors.json";
import printedData from "../src/data/intelligence/printed.json";
import semanticsData from "../src/data/intelligence/semantics.json";
import damageAnalysisData from "../src/data/intelligence/damage-analysis.json";
import synergiesData from "../src/data/intelligence/synergies.json";

siteUpdateSchema.parse({schemaVersion:1,game:"gundam-assemble",cards,factionColors:colors});
const manifest = bandaiImageManifestSchema.parse(imageManifest);
const imageHashes = new Map<string, string>();
for (const card of cards) {
  for (const image of card.images ?? []) {
    if (image.category !== "official-bandai") continue;
    const bytes=await readFile(new URL(`../public${image.src}`,import.meta.url));
    if(bytes.toString("ascii",0,4)!=="RIFF" || bytes.toString("ascii",8,12)!=="WEBP") throw Error(`Invalid local image: ${image.src}`);
    imageHashes.set(image.src, createHash("sha256").update(bytes).digest("hex"));
  }
}
const printed = await validatePrintedData(printedData, cards, manifest.images, imageHashes);
const semantics = validateSemanticsData(semanticsData, printed);
const damage = validateDamageAnalysisData(damageAnalysisData, printed);
const synergies = validateSynergyData(synergiesData, printed);
console.log(
  `Catalogs valid: ${cards.filter((card) => card.kind === "unit").length} Unit Cards, ${cards.filter((card) => card.kind === "tactics").length} Tactics Cards.`,
);
const officialCount = cards.filter(card => card.source.kind === "official").length;
const sectionCount = printed.cards.reduce((count, card) => count + card.sections.length, 0);
console.log(`Printed data valid: ${printed.cards.length}/${officialCount} official cards annotated (${sectionCount} sections).`);
const verified = semantics.records.filter(record => record.status === "verified").length;
console.log(`Rule semantics valid: ${verified} verified, ${semantics.records.length - verified} pending.`);
const weapons = damage.cards.flatMap(card => card.weapons);
console.log(`Damage analysis valid: ${weapons.length} weapons, ${weapons.filter(weapon => weapon.missing).length} partial.`);
console.log(`Synergies valid: ${synergies.sources.length} reviewed cards, ${synergies.relationships.length} relationships.`);
for (const card of printed.cards) {
  for (const section of card.absentSections ?? []) {
    console.log(`${card.code}: catalog ${section.kind} "${section.name}" is absent from the verified card image.`);
  }
}
