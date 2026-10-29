import { cards } from "../src/domain/catalog";
import { siteUpdateSchema } from "../src/domain/site-update";
import colors from "../src/data/faction-colors.json";
import { readFile } from "node:fs/promises";

siteUpdateSchema.parse({schemaVersion:1,game:"gundam-assemble",cards,factionColors:colors});
for (const card of cards) {
  for (const image of card.images ?? []) {
    if (image.category !== "official-bandai") continue;
    const bytes=await readFile(new URL(`../public${image.src}`,import.meta.url));
    if(bytes.toString("ascii",0,4)!=="RIFF" || bytes.toString("ascii",8,12)!=="WEBP") throw Error(`Immagine locale non valida: ${image.src}`);
  }
}
console.log(
  `Cataloghi validi: ${cards.filter((card) => card.kind === "unit").length} Unit Cards, ${cards.filter((card) => card.kind === "tactics").length} Tactics Cards.`,
);
