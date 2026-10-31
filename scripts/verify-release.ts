import { readFile, readdir } from "node:fs/promises";
import { cards } from "../src/domain/catalog";
import privacy from "../src/data/privacy.json";

const root = new URL("../dist/",import.meta.url);
const files = await readdir(root,{recursive:true});
const notice = await readFile(new URL("privacy/index.html",root),"utf8");
for (const required of [privacy.controller, privacy.email, "hangar.archive.v1", "hangar.catalog.v1", "hangar.match.v1", "Your rights"]) {
  if (!required || !notice.includes(required)) throw new Error("The static privacy notice is missing required content.");
}
const home = await readFile(new URL("index.html",root),"utf8");
if (!home.includes('href="/privacy/"')) throw new Error("Privacy notice link missing from the public home page.");
if (!home.includes('href="#match"')) throw new Error("Battle Companion link missing from the public home page.");
const forbidden = ["DATA MANAGEMENT / LOCAL", "Export site update", "Save card", "@vite/client"];
for (const file of files.filter(file=>/\.(?:html|js)$/.test(file))) {
  const content = await readFile(new URL(file.replaceAll("\\","/"),root),"utf8");
  for (const marker of forbidden) if (content.includes(marker)) throw new Error(`Public build contains development content: ${file} (${marker}).`);
  if (file.endsWith(".html") && /href=["']#admin["']/.test(content)) throw new Error("Administration link found in the public page.");
}
for (const card of cards) {
  for (const image of card.images ?? []) {
    if (image.category !== "official-bandai") continue;
    const bytes = await readFile(new URL(image.src.slice(1),root));
    if (bytes.toString("ascii",0,4)!=="RIFF" || bytes.toString("ascii",8,12)!=="WEBP") throw new Error(`Missing or invalid release image: ${image.src}`);
  }
}
console.log(`Public release verified: ${cards.length} cards; editor excluded from the build; local images present.`);
