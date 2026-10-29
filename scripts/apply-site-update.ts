import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MAX_CATALOG_BYTES } from "../src/domain/catalog-editor";
import { applySiteUpdate } from "./lib/site-update-files";

const file = process.argv[2];
if (!file || process.argv.length !== 3) throw new Error('Uso: npm run catalog:apply -- "percorso/hangar-aggiornamento-sito.json"');
if ((await stat(file)).size > MAX_CATALOG_BYTES) throw new Error("File troppo grande: massimo 20 MB.");
const result = await applySiteUpdate(JSON.parse(await readFile(file,"utf8")),new URL("../",import.meta.url));
console.log(`${result.cards} schede e colori applicati ai file del progetto.`);
console.log(`Backup precedente: ${fileURLToPath(result.backup)}`);
console.log("Ora esegui npm run release:check, poi pubblica il progetto aggiornato su Vercel.");
