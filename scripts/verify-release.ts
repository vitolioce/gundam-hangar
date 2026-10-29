import { readFile, readdir } from "node:fs/promises";
import { cards } from "../src/domain/catalog";

const root = new URL("../dist/",import.meta.url);
const files = await readdir(root,{recursive:true});
const forbidden = ["GESTIONE DATI / LOCALE", "Esporta aggiornamento sito", "Salva scheda", "@vite/client"];
for (const file of files.filter(file=>/\.(?:html|js)$/.test(file))) {
  const content = await readFile(new URL(file.replaceAll("\\","/"),root),"utf8");
  for (const marker of forbidden) if (content.includes(marker)) throw new Error(`Build pubblica contiene contenuti di sviluppo: ${file} (${marker}).`);
  if (file.endsWith(".html") && /href=["']#admin["']/.test(content)) throw new Error("Link amministrazione presente nella pagina pubblica.");
}
for (const card of cards) {
  for (const image of card.images ?? []) {
    if (image.category !== "official-bandai") continue;
    const bytes = await readFile(new URL(image.src.slice(1),root));
    if (bytes.toString("ascii",0,4)!=="RIFF" || bytes.toString("ascii",8,12)!=="WEBP") throw new Error(`Immagine mancante o non valida nella release: ${image.src}`);
  }
}
console.log(`Release pubblica verificata: ${cards.length} schede; editor assente dalla build; immagini locali presenti.`);
