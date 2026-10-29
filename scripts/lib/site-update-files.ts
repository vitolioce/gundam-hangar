import { mkdir, readFile, writeFile } from "node:fs/promises";
import { catalogSchema, GAME } from "../../src/domain/schemas";
import { siteUpdateSchema } from "../../src/domain/site-update";

export async function applySiteUpdate(input: unknown, root: URL) {
  const update = siteUpdateSchema.parse(input);
  const files = ["units.json", "tactics.json", "faction-colors.json"];
  const originals = await Promise.all(files.map(file => readFile(new URL(`src/data/${file}`,root),"utf8")));
  const current = originals.slice(0,2).flatMap(text => catalogSchema.parse(JSON.parse(text)).cards);
  for (const card of update.cards) {
    const old = current.find(item => item.id === card.id);
    if (old && old.kind !== card.kind) throw new Error(`Il tipo della carta esistente ${card.id} non può cambiare.`);
    for (const image of card.images ?? []) {
      if (image.category !== "official-bandai") continue;
      const bytes = await readFile(new URL(`public${image.src}`,root));
      if (bytes.toString("ascii",0,4) !== "RIFF" || bytes.toString("ascii",8,12) !== "WEBP")
        throw new Error(`Immagine locale non valida: ${image.src}`);
    }
  }
  const values = [
    {schemaVersion:1,game:GAME,cards:update.cards.filter(card=>card.kind==="unit")},
    {schemaVersion:1,game:GAME,cards:update.cards.filter(card=>card.kind==="tactics")},
    update.factionColors,
  ];
  const backup = new URL(`backups/catalog/${new Date().toISOString().replace(/[:.]/g,"-")}/`,root);
  await mkdir(backup,{recursive:true});
  await Promise.all(files.map((file,index)=>writeFile(new URL(file,backup),originals[index])));
  try {
    for (const [index,file] of files.entries())
      await writeFile(new URL(`src/data/${file}`,root),JSON.stringify(values[index],null,2)+"\n");
  } catch (cause) {
    await Promise.all(files.map((file,index)=>writeFile(new URL(`src/data/${file}`,root),originals[index])));
    throw cause;
  }
  return {backup, cards:update.cards.length};
}
