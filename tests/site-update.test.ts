import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { cards } from "./fixtures/bandai";
import { emptyCatalogEdits, saveCardEdit, setCardHidden } from "../src/domain/catalog-editor";
import { makeSiteUpdate, siteUpdateSchema } from "../src/domain/site-update";
import { applySiteUpdate } from "../scripts/lib/site-update-files";
import type { Card } from "../src/domain/schemas";

const unit={...cards.find(card=>card.kind==="unit")!,images:[]};
const tactic={...cards.find(card=>card.kind==="tactics")!,images:[]};
const roots:string[]=[];
async function workspace() {
  const path=await mkdtemp(join(tmpdir(),"hangar-release-test-")); roots.push(path);
  const root=pathToFileURL(path+sep);
  await mkdir(new URL("src/data/",root),{recursive:true});
  const catalog=(cards:Card[])=>JSON.stringify({schemaVersion:1,game:"gundam-assemble",cards});
  await writeFile(new URL("src/data/units.json",root),catalog([unit]));
  await writeFile(new URL("src/data/tactics.json",root),catalog([tactic]));
  await writeFile(new URL("src/data/faction-colors.json",root),'{}');
  return root;
}
afterEach(async()=>{
  for(const path of roots.splice(0)) {
    // Only delete the exact temporary directory created by this test.
    if(dirname(resolve(path))!==resolve(tmpdir()) || !basename(path).startsWith("hangar-release-test-")) throw Error("Percorso temporaneo inatteso.");
    await rm(path,{recursive:true,force:true});
  }
});

describe("aggiornamenti locali destinati al sito pubblico",()=>{
  it("esporta dati salvati, visibilità e colori senza includere build o stato dell’editor",()=>{
    let edits=saveCardEdit([unit,tactic],emptyCatalogEdits(),{...unit,name:"TEST AGGIORNAMENTO"});
    edits=setCardHidden({...edits,factionColors:{zeon:"#123456"}},tactic.id,true);
    const update=makeSiteUpdate([unit,tactic],edits);
    expect(update.cards).toHaveLength(1);
    expect(update.cards[0].name).toBe("TEST AGGIORNAMENTO");
    expect(update.cards[0].id).toBe(unit.id);
    expect(update.cards[0].locallyEdited).toBeUndefined();
    expect(update.factionColors.zeon).toBe("#123456");
    expect(update).not.toHaveProperty("builds");
    expect(update).not.toHaveProperty("hiddenIds");
    expect(()=>siteUpdateSchema.parse({...update,cards:[unit,{...unit,id:"TEST-DUPLICATE",code:unit.code?.toLowerCase()}]})).toThrow();
  });
  it("applica entrambi i cataloghi e i colori conservando il backup precedente",async()=>{
    const root=await workspace();
    const before=await readFile(new URL("src/data/units.json",root),"utf8");
    const update=makeSiteUpdate([{...unit,name:"TEST PUBBLICATO"},tactic],emptyCatalogEdits());
    const result=await applySiteUpdate(update,root);
    expect(JSON.parse(await readFile(new URL("src/data/units.json",root),"utf8")).cards[0].name).toBe("TEST PUBBLICATO");
    expect(JSON.parse(await readFile(new URL("src/data/tactics.json",root),"utf8")).cards[0].id).toBe(tactic.id);
    expect(await readFile(new URL("units.json",result.backup),"utf8")).toBe(before);
    expect(JSON.parse(await readFile(new URL("src/data/faction-colors.json",root),"utf8"))).toEqual(update.factionColors);
    expect((await readdir(new URL("src/data/",root))).some(file=>file.endsWith(".next"))).toBe(false);
  });
  it("rifiuta cambio di tipo e immagini mancanti senza modificare i file",async()=>{
    const root=await workspace();
    const before=await readFile(new URL("src/data/units.json",root),"utf8");
    const invalidType=makeSiteUpdate([{...tactic,id:unit.id}],emptyCatalogEdits());
    await expect(applySiteUpdate(invalidType,root)).rejects.toThrow("tipo");
    const missingImage=makeSiteUpdate([cards.find(card=>card.id===unit.id)!],emptyCatalogEdits());
    await expect(applySiteUpdate(missingImage,root)).rejects.toThrow();
    expect(await readFile(new URL("src/data/units.json",root),"utf8")).toBe(before);
  });
});
