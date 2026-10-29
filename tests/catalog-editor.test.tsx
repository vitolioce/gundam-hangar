import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyFilters, filterCards } from "../src/domain/catalog";
import { cards } from "./fixtures/bandai";
import { cardImageSchema, type Card } from "../src/domain/schemas";
import { createCardDraft, editableCatalog, emptyCatalogEdits, exportCatalog, mergeCatalogImport, parseCatalogImport, parseEditorFile, restoreCardEdit, saveCardEdit, setCardHidden, visibleCatalog } from "../src/domain/catalog-editor";
import { CATALOG_STORAGE_KEY, loadCatalogEdits, saveCatalogEdits } from "../src/lib/catalog-storage";
import { recordRows, rowsRecord } from "../src/components/AdminFields";
import { CardArtwork, CardImageDetails } from "../src/components/CardArtwork";
import CardEditor from "../src/components/CardEditor";
import type { StoragePort } from "../src/lib/storage";

const unit = cards.find(c=>c.kind === "unit")!;
const tactic = cards.find(c=>c.kind === "tactics")!;
const edited = { ...unit, name: "SOLO TEST EDITOR", stats: { HP: "07", VP: null, Timeline: 0 } };
const memoryStorage = (): StoragePort => {
  const values = new Map<string,string>();
  return { getItem: key=>values.get(key) ?? null, setItem: (key,value)=>{values.set(key,value);} };
};

describe("editor locale del catalogo", () => {
  it("non reintroduce copie wiki rimosse o obsolete e conserva il backup originale", () => {
    const old={...unit,source:{...unit.source,kind:"community-wiki" as const},name:"COPIA WIKI VECCHIA",images:undefined};
    const retired={...old,id:"wiki-tactics-crimson-execution",kind:"tactics" as const,timing:null};
    const edits={...emptyCatalogEdits(),cards:[old,retired]};
    const backup=JSON.stringify(edits);
    expect(visibleCatalog(cards,edits)).toEqual(cards);
    expect(JSON.stringify(edits)).toBe(backup);
    const olderOfficial={...unit,images:undefined};
    expect(editableCatalog(cards,{...emptyCatalogEdits(),cards:[olderOfficial]}).find(card=>card.id===unit.id)?.images).toEqual(unit.images);
  });
  it("applica le modifiche ai cataloghi senza mutare i dati iniziali o dedurre valori mancanti", () => {
    const edits = saveCardEdit(cards, emptyCatalogEdits(), edited);
    const visible = visibleCatalog(cards,edits);
    expect(filterCards(visible,{...emptyFilters,query:"SOLO TEST EDITOR"})).toHaveLength(1);
    const result = visible.find(c=>c.id === unit.id)!;
    expect(result).toMatchObject({ name:"SOLO TEST EDITOR",locallyEdited:true,stats:{HP:"07",VP:null,Timeline:0} });
    expect(unit.name).not.toBe("SOLO TEST EDITOR");
    expect(result.source).toEqual(unit.source);
    expect(emptyCatalogEdits().cards).toEqual([]);
  });
  it("nasconde e ripristina le schede senza perdere le loro modifiche", () => {
    let edits = saveCardEdit(cards,emptyCatalogEdits(),edited);
    edits = setCardHidden(edits,unit.id,true);
    expect(visibleCatalog(cards,edits).find(c=>c.id === unit.id)).toBeUndefined();
    expect(editableCatalog(cards,edits).find(c=>c.id === unit.id)?.name).toBe(edited.name);
    edits = setCardHidden(edits,unit.id,false);
    expect(visibleCatalog(cards,edits).find(c=>c.id === unit.id)?.name).toBe(edited.name);
    expect(visibleCatalog(cards,restoreCardEdit(edits,unit.id))).toEqual(cards);
  });
  it("crea nuove schede vuote e richiede nome e fonte prima di salvarle", () => {
    for (const kind of ["unit","tactics"] as const) {
      const draft = createCardDraft(kind);
      expect(draft.name).toBe(""); expect(draft.text).toBeNull();
      if (draft.kind === "unit") expect(draft.stats).toEqual({});
      else expect(draft.timing).toBeNull();
      expect(()=>saveCardEdit(cards,emptyCatalogEdits(),draft)).toThrow();
      const ready = {...draft,name:"SOLO TEST NUOVA SCHEDA",source:unit.source};
      const next = saveCardEdit(cards,emptyCatalogEdits(),ready);
      expect(visibleCatalog(cards,next)).toHaveLength(cards.length+1);
    }
  });
  it("importa atomicamente senza cancellare le carte omesse e rifiuta cambio di tipo", () => {
    const edits = emptyCatalogEdits();
    const imported = parseCatalogImport(JSON.stringify(exportCatalog([edited,tactic])));
    expect(visibleCatalog(cards,mergeCatalogImport(cards,edits,imported.cards))).toHaveLength(cards.length);
    const wrongType: Card = {...tactic,id:unit.id};
    expect(()=>mergeCatalogImport(cards,edits,[edited,wrongType])).toThrow();
    expect(edits.cards).toEqual([]);
    expect(()=>mergeCatalogImport(cards,edits,[wrongType])).toThrow(/tipo/);
    expect(()=>parseCatalogImport(JSON.stringify({schemaVersion:1,game:"gundam-card-game",cards:[]}))).toThrow();
    expect(()=>parseCatalogImport(JSON.stringify(exportCatalog([unit])).replace('"source":','"unknown":'))).toThrow();
  });
  it("distingue backup e catalogo e conserva nascoste e dati personali nel round trip", () => {
    const edits = setCardHidden(saveCardEdit(cards,emptyCatalogEdits(),edited),unit.id,true);
    const backup = parseEditorFile(JSON.stringify(edits));
    expect(backup).toEqual({kind:"backup",edits});
    expect(parseEditorFile(JSON.stringify(exportCatalog(cards))).kind).toBe("catalog");
    expect(()=>parseEditorFile("{" )).toThrow();
    expect(()=>parseEditorFile(JSON.stringify({...edits,hiddenIds:[unit.id,unit.id]}))).toThrow();
  });
});

describe("persistenza del catalogo", () => {
  it("ricarica le modifiche e non usa la chiave delle build", () => {
    const storage=memoryStorage();
    expect(loadCatalogEdits(storage)).toEqual(emptyCatalogEdits());
    const edits=saveCardEdit(cards,emptyCatalogEdits(),edited);
    saveCatalogEdits(storage,edits);
    expect(loadCatalogEdits(storage)).toEqual(edits);
    expect(storage.getItem("hangar.archive.v1")).toBeNull();
  });
  it("segnala storage corrotto o quota esaurita senza sovrascrivere il contenuto", () => {
    const storage=memoryStorage();storage.setItem(CATALOG_STORAGE_KEY,"broken");
    expect(()=>loadCatalogEdits(storage)).toThrow();
    expect(storage.getItem(CATALOG_STORAGE_KEY)).toBe("broken");
    expect(()=>saveCatalogEdits({getItem:()=>null,setItem:()=>{throw new Error("quota");}},emptyCatalogEdits())).toThrow("quota");
  });
});

describe("campi e immagini", () => {
  it("conserva zeri iniziali, numeri e null e rifiuta chiavi duplicate", () => {
    const record={HP:"07",VP:null,Timeline:0};
    expect(rowsRecord(recordRows(record))).toEqual(record);
    expect(()=>rowsRecord([{key:"HP",type:"text",value:"1"},{key:"HP",type:"text",value:"2"}])).toThrow();
    expect(()=>rowsRecord([{key:"HP",type:"number",value:"bad"}])).toThrow();
    expect(()=>rowsRecord([{key:"__proto__",type:"text",value:"bad"}])).toThrow();
  });
  it("mostra le immagini ufficiali locali e mantiene le immagini personali incorporate", () => {
    expect(existsSync("public/cards/discord")).toBe(false);
    expect(existsSync("data-sources/discord-card-info")).toBe(false);
    expect(cards.every(c=>c.images?.[0]?.category === "official-bandai")).toBe(true);
    const image={id:"test",src:"data:image/png;base64,aGVsbG8=",alt:"Test",width:1,height:1,sourceUrl:unit.source.url,category:"user-provided",caption:"Test",rotation:0};
    expect(cardImageSchema.safeParse(image).success).toBe(true);
    expect(cardImageSchema.safeParse({...image,src:"https://cdn.discordapp.com/attachments/card.png"}).success).toBe(false);
    expect(cardImageSchema.safeParse({...image,src:"data:image/svg+xml;base64,aGVsbG8="}).success).toBe(false);
    expect(cardImageSchema.safeParse({...image,category:"official-bandai",src:"/images/bandai/../../secret.webp"}).success).toBe(false);
    expect(renderToStaticMarkup(<CardArtwork card={{...unit,images:[]}} />)).toContain("Immagine non disponibile");
    const html=renderToStaticMarkup(<CardImageDetails card={unit} />);
    expect(html).toContain("IMMAGINE UFFICIALE BANDAI");
    expect(html).toContain(unit.images![0].src);
    expect(html).toContain(`download="${unit.code}.webp"`);
  });
  it("offre campi delle unità e delle tattiche nel modulo", () => {
    const props={isNew:false,disabled:false,onSave:()=>{},onCancel:()=>{},onDirty:()=>{}};
    expect(renderToStaticMarkup(<CardEditor {...props} card={unit} />)).toContain("Statistiche");
    expect(renderToStaticMarkup(<CardEditor {...props} card={tactic} />)).toContain("Timing");
    expect(renderToStaticMarkup(<CardEditor {...props} card={unit} />)).toContain("Salva scheda");
  });
});
