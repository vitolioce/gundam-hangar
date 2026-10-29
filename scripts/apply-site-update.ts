import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MAX_CATALOG_BYTES } from "../src/domain/catalog-editor";
import { applySiteUpdate } from "./lib/site-update-files";

const file = process.argv[2];
if (!file || process.argv.length !== 3) throw new Error('Usage: npm run catalog:apply -- "path/hangar-site-update.json"');
if ((await stat(file)).size > MAX_CATALOG_BYTES) throw new Error("File too large: maximum 20 MB.");
const result = await applySiteUpdate(JSON.parse(await readFile(file,"utf8")),new URL("../",import.meta.url));
console.log(`${result.cards} cards and faction colors applied to the project files.`);
console.log(`Previous data backed up to: ${fileURLToPath(result.backup)}`);
console.log("Run npm run release:check, then deploy the updated project to Vercel.");
