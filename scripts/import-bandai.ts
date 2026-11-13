import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { importBandaiSnapshot, attachBandaiImages, bandaiImageManifestSchema, type BandaiIdentity } from "../src/domain/bandai-import";
import { catalogSchema } from "../src/domain/schemas";

const read = async (path: string) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const identities: Record<string, BandaiIdentity[]> = await read("../data-sources/bandai-identities-2026-10-29.json");
const imageManifest = bandaiImageManifestSchema.parse(await read("../data-sources/bandai-images-2026-10-29.json"));
const results = await Promise.all(([ ["unit", "units"], ["tactics", "tactics"] ] as const).map(async ([kind, file]) => {
  const official = importBandaiSnapshot(await read(`../data-sources/bandai-${file}-2026-10-29.json`), kind, identities[kind]);
  const catalog = official;
  return { file, catalog, official };
}));
const combined = catalogSchema.parse({schemaVersion:1, game:"gundam-assemble", cards:results.flatMap(result => result.catalog.cards)}).cards;
if (new Set(combined.map(card => card.code)).size !== combined.length) throw new Error("Codice Bandai duplicato.");
const withImages = attachBandaiImages(combined, imageManifest);
// Verify all local originals before replacing either catalog. No network or wiki input.
for (const image of imageManifest.images) {
  const bytes = await readFile(new URL(`../public${image.src}`, import.meta.url));
  if (bytes.toString("ascii",0,4) !== "RIFF" || bytes.toString("ascii",8,12) !== "WEBP" ||
    createHash("sha256").update(bytes).digest("hex") !== image.sha256)
    throw new Error(`Immagine Bandai non valida o modificata: ${image.code}`);
}
for (const result of results) {
  const path = `../src/data/${result.file}.json`;
  const current = catalogSchema.parse(await read(path));
  const scans = current.cards.filter(card => card.set === "DX01");
  result.catalog = catalogSchema.parse({
    ...result.catalog,
    cards: [...withImages.filter(card => card.kind === result.official.cards[0].kind), ...scans],
  });
}
const finalCards = results.flatMap(result => result.catalog.cards);
catalogSchema.parse({ schemaVersion: 1, game: "gundam-assemble", cards: finalCards });
if (new Set(finalCards.map(card => card.code)).size !== finalCards.length) throw new Error("Codice Bandai duplicato.");
// All input validation finishes before any catalog is replaced.
for (const {file, catalog} of results) {
  await writeFile(new URL(`../src/data/${file}.json`, import.meta.url), JSON.stringify(catalog, null, 2) + "\n");
  console.log(`${file}: ${catalog.cards.length} schede esclusivamente Bandai, tutte con immagine locale.`);
}
const official = withImages;
const report = [
  "# Importazione Bandai — 29 ottobre 2026", "",
  "Fonte: sito ufficiale BANDAI Hobby, lingua English (USA). 15 unità e 45 tattiche nelle liste complete ST01, PA01, EX01 ed EX02 (tattiche: 3 pagine, 20 + 20 + 5).", "",
  `${official.length} schede esclusivamente Bandai, una per codice ufficiale. Rimosse le 52 voci esclusivamente wiki e le varianti Demo. ${official.filter(card => card.id.startsWith("wiki-")).length} ID storici riutilizzati soltanto come identificatori tecnici per conservare le build. Nessun dato wiki è usato nella rigenerazione.`, "",
  "## Provenienza e corrispondenze", "",
  "Il manifest bandai-identities-2026-10-29.json registra gli ID già associati alle carte ufficiali. Crimson Execution è presente una sola volta, codice ST01-T10. I riferimenti alle carte rimosse restano nelle build come non disponibili, senza cancellare selezioni o quantità. Le vecchie copie wiki salvate nel browser non ricompaiono nel catalogo e non sostituiscono i dati Bandai; il backup originale resta recuperabile.", "",
  "Le schede ufficiali sono ricostruite dai dettagli Bandai: non ereditano descrizioni, serie, armi o costi della wiki. Il nome visualizzato dell’unità aggiunge il Signature Tag tra parentesi; Official Name conserva il nome esatto. Faction è la classificazione editoriale dei soli Trait ufficiali appartenenti alle fazioni già presenti nell’app. Pilot e serie non sono dedotti. I refusi e le maiuscole della fonte restano invariati.", "",
  "## Limiti della trascrizione", "",
  "Sono acquisiti codici carta, modello, HP/VP/TL delle unità, Signature Tag, Trait, Block Icon, set, armi, abilità, Effect Type ed effetti/critici delle tattiche. Le etichette alternative delle icone di abilità sono conservate come testo. Effect Type non è trasformato in timing.", "",
  "I valori esposti soltanto nelle immagini non sono tutti trascritti nei campi ricercabili, ma sono consultabili nelle immagini ufficiali incluse. Gli avvisi segnalano questa differenza. 60 WebP originali sono distribuiti in public/images/bandai/: unità orizzontali e tattiche verticali. Il manifest bandai-images-2026-10-29.json conserva URL fonte, dimensioni e SHA-256. Tutti i file vengono verificati prima dell’importazione. L’app non carica immagini da remoto.", "",
  "La pagina Rules/FAQ è accessibile e registrata tra le fonti. Questo aggiornamento riguarda i cataloghi: i documenti di regolamento non sono stati trascritti e la legalità delle build resta non verificata.", "",
  "## Riproduzione", "", "`npm run import:bandai` ricostruisce offline solo il catalogo ufficiale dalle catture Bandai, dai manifest e dalle immagini locali. Il vecchio comando import:wiki delega a Bandai e non reimporta la wiki. Le catture wiki restano esclusivamente un archivio storico, fuori dal catalogo e dalla build del sito. Le personalizzazioni esplicite delle schede ufficiali e le carte personali continuano a funzionare.", "",
  "I contenuti ufficiali restano dei rispettivi titolari e non ricevono la licenza CC BY-SA della vecchia raccolta wiki. Fonte, data e attribuzione sono presenti su ciascuna scheda e immagine. HANGAR resta un progetto fan-made non affiliato.", "",
].join("\n");
await writeFile(new URL("../data-sources/BANDAI-IMPORT-REPORT.md", import.meta.url), report);
