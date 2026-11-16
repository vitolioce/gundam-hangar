import { readFile, readdir } from "node:fs/promises";
import { unitComponents } from "../src/data/unit-components";
import { cards } from "../src/domain/catalog";
import privacy from "../src/data/privacy.json";
import { viewPaths } from "../src/domain/navigation";

const root = new URL("../dist/",import.meta.url);
const files = await readdir(root,{recursive:true});
const notice = await readFile(new URL("privacy/index.html",root),"utf8");
for (const required of [privacy.controller, privacy.email, "hangar.archive.v1", "hangar.catalog.v1", "hangar.match.v1", "Your rights"]) {
  if (!required || !notice.includes(required)) throw new Error("The static privacy notice is missing required content.");
}
const home = await readFile(new URL("index.html",root),"utf8");
if (!home.includes('href="/privacy/"')) throw new Error("Privacy notice link missing from the public home page.");
if (!home.includes(`href="${viewPaths.match}"`)) throw new Error("Battle Companion link missing from the public home page.");
if (!home.includes('id="changelog"')) throw new Error("Changelog missing from the public home page.");
for (const [view, path] of Object.entries(viewPaths)) {
  if (view === "overview" || view === "admin") continue;
  const page = await readFile(new URL(`${path.slice(1)}/index.html`, root), "utf8");
  if (!page.includes('id="main-content"')) throw new Error(`Workspace page missing at ${path}.`);
}
if (files.some(file => file.replaceAll("\\", "/") === "admin/index.html")) throw new Error("Administration page found in the public build.");
if (files.some(file => file.replaceAll("\\", "/").startsWith("raw_data/"))) throw new Error("Raw card scans found in the public build.");
const forbidden = ["DATA MANAGEMENT / LOCAL", "Export site update", "Save card", "@vite/client"];
for (const file of files.filter(file=>/\.(?:html|js)$/.test(file))) {
  const content = await readFile(new URL(file.replaceAll("\\","/"),root),"utf8");
  for (const marker of forbidden) if (content.includes(marker)) throw new Error(`Public build contains development content: ${file} (${marker}).`);
  if (file.endsWith(".html") && /href=["'](?:#admin|\/admin\/?)["']/.test(content)) throw new Error("Administration link found in the public page.");
}
const imagePaths = new Set([
  ...cards.flatMap(card => (card.images ?? []).filter(image => image.category !== "user-provided").map(image => image.src)),
  ...Object.values(unitComponents).map(component => component.image),
]);
for (const path of imagePaths) {
  const bytes = await readFile(new URL(path.slice(1), root));
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error(`Missing or invalid release image: ${path}`);
  }
}
console.log(`Public release verified: ${cards.length} cards; editor excluded from the build; local images present.`);
