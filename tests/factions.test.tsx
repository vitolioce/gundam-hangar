import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyFilters, filterCards, filterOptions } from "../src/domain/catalog";
import { cards } from "./fixtures/bandai";
import { badgeContrast, factionColor, factionColorsSchema, factionKey, listFactions, readableBadgeText, splitFactions } from "../src/domain/factions";
import { catalogEditsSchema, emptyCatalogEdits, exportCatalog, mergeCatalogImport, parseEditorFile, restoreCardEdit, saveCardEdit, saveFactionColors, setCardHidden } from "../src/domain/catalog-editor";
import { CATALOG_STORAGE_KEY, loadCatalogEdits, saveCatalogEdits } from "../src/lib/catalog-storage";
import { CardFaction } from "../src/components/CardFaction";
import { FactionColorsProvider } from "../src/components/FactionColorsContext";

const delta = cards.find(card => card.id === "wiki-unit-delta-plus-rapid-response")!;

describe("badge per fazione", () => {
  it("separa le fazioni e rimuove duplicati senza alterare la scheda originale", () => {
    expect(splitFactions(" Earth Federation, Londo Bell; earth federation\nZeon, ")).toEqual(["Earth Federation","Londo Bell","Zeon"]);
    expect(splitFactions(null)).toEqual([]);
    const original = delta.faction;
    const html = renderToStaticMarkup(<CardFaction card={delta} />);
    expect(html.match(/class="card-faction"/g)).toHaveLength(4);
    expect(html).toContain("Earth Federation"); expect(html).toContain("Londo Bell");
    expect(delta.faction).toBe(original);
  });
  it("usa il colore scelto per una fazione in tutti i suoi badge", () => {
    const html = renderToStaticMarkup(<FactionColorsProvider colors={{"earth federation":"#112233"}}><CardFaction card={delta}/></FactionColorsProvider>);
    expect(html).toContain("background-color:#112233");
    expect(html).toContain(`background-color:${factionColor("Londo Bell")}`);
    expect(factionKey("  EARTH   Federation ")).toBe("earth federation");
    expect(factionColor(" EARTH Federation ",{"earth federation":"#112233"})).toBe("#112233");
  });
  it("mantiene colori distinti e leggibili per tutte le fazioni attuali", () => {
    const names = listFactions(cards);
    const colors = names.map(name => factionColor(name));
    expect(colors.every(color=>/^#[0-9a-f]{6}$/i.test(color))).toBe(true);
    for (const color of colors) expect(badgeContrast(color,readableBadgeText(color))).toBeGreaterThanOrEqual(4.5);
    expect(readableBadgeText("#000000")).toBe("#FFFFFF");
    expect(readableBadgeText("#FFFFFF")).toBe("#000000");
    for (let level = 0; level <= 255; level++) {
      const grey = "#" + level.toString(16).padStart(2,"0").repeat(3);
      expect(badgeContrast(grey,readableBadgeText(grey))).toBeGreaterThanOrEqual(4.5);
    }
    expect(factionColor("Nome nuovo")).toBe(factionColor("NOME NUOVO"));
    expect(renderToStaticMarkup(<CardFaction card={{...delta,faction:null,metadata:{},traits:[]}}/>)).toContain("Faction not specified");
  });
  it("filtra anche carte con più fazioni usando una singola fazione", () => {
    expect(filterOptions([delta],"faction")).toEqual(["Earth Federation","Londo Bell","Rapid Response","Riddhe Marcenas"]);
    for (const faction of ["Earth Federation","Londo Bell"]) expect(filterCards([delta],{...emptyFilters,faction})).toEqual([delta]);
    expect(filterCards([delta],{...emptyFilters,faction:"Zeon"})).toEqual([]);
  });
});

describe("persistenza dei colori", () => {
  it("legge i salvataggi e backup precedenti senza colori", () => {
    const legacy={schemaVersion:1,game:"gundam-assemble",cards:[delta],hiddenIds:[delta.id]};
    const parsed=catalogEditsSchema.parse(legacy);
    expect(parsed.factionColors).toEqual({});
    expect(parsed.cards).toEqual([delta]); expect(parsed.hiddenIds).toEqual([delta.id]);
    expect(parseEditorFile(JSON.stringify(legacy))).toEqual({kind:"backup",edits:parsed});
    expect(loadCatalogEdits({getItem:()=>JSON.stringify(legacy),setItem:()=>{throw Error("Non deve scrivere");}})).toEqual(parsed);
  });
  it("conserva i colori quando vengono modificate, nascoste, ripristinate o importate carte", () => {
    const edits=saveFactionColors(emptyCatalogEdits(),{"earth federation":"#aabbcc"});
    expect(edits.factionColors).toEqual({"earth federation":"#AABBCC"});
    const modified=saveCardEdit(cards,edits,delta);
    for (const next of [setCardHidden(modified,delta.id,true),restoreCardEdit(modified,delta.id),mergeCatalogImport(cards,edits,exportCatalog([delta]).cards)]) {
      expect(next.factionColors).toEqual(edits.factionColors);
    }
    const values=new Map<string,string>();
    const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
    saveCatalogEdits(storage,modified);
    expect(values.has(CATALOG_STORAGE_KEY)).toBe(true);
    expect(loadCatalogEdits(storage)).toEqual(modified);
    expect(parseEditorFile(JSON.stringify(modified))).toEqual({kind:"backup",edits:modified});
  });
  it("rifiuta colori o chiavi non validi e consente il ripristino dei predefiniti", () => {
    expect(factionColorsSchema.safeParse({"zeon":"#123"}).success).toBe(false);
    expect(factionColorsSchema.safeParse({"zeon":"red; background:url(https://example.com)"}).success).toBe(false);
    expect(factionColorsSchema.safeParse({"Zeon":"#112233"}).success).toBe(false);
    expect(factionColorsSchema.safeParse(JSON.parse('{"__proto__":"#112233"}')).success).toBe(false);
    const edits=saveFactionColors(emptyCatalogEdits(),{"zeon":"#112233"});
    expect(saveFactionColors(edits,{}).factionColors).toEqual({});
    expect(listFactions([],{"nome personale":"#112233"})).toEqual(["nome personale"]);
  });
});
