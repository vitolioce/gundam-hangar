import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEMO_SET, emptyFilters, filterCards, filterOptions, MISSING_STAT, statFilterOptions, statFilterValue, tacticsTypeOptions } from "../src/domain/catalog";
import { cards } from "./fixtures/bandai";
import type { UnitCard } from "../src/domain/schemas";
import { CatalogBrowser } from "../src/components/Catalog";
import { CardStats } from "../src/components/CardStats";

const delta=cards.find(card=>card.id === "wiki-unit-delta-plus-rapid-response") as UnitCard;
// Synthetic filter fixture; not part of the published catalog.
const buster: UnitCard={...delta,id:"TEST-ONLY-FILTER",faction:"Z.A.F.T.",stats:{HP:"12",VP:"07",Timeline:"03"}};

it("unifica i tipi Bandai scritti con maiuscole diverse senza alterare la fonte", () => {
  const starter = cards.find(card => card.code === "ST01-T05")!;
  const expansion = cards.find(card => card.code === "EX02-T01")!;
  expect(starter.metadata?.Type).toBe("Command");
  expect(expansion.metadata?.Type).toBe("command");
  expect(tacticsTypeOptions([starter, expansion])).toEqual(["Command"]);
  expect(filterCards([starter, expansion], {...emptyFilters, tacticsType:"Command"})).toHaveLength(2);
});

describe("filtri statistiche", () => {
  it("filtra HP, VP e Timeline singolarmente e in combinazione con gli altri filtri", () => {
    expect(filterCards([buster,delta],{...emptyFilters,hp:"12"})).toEqual([buster]);
    expect(filterCards([buster,delta],{...emptyFilters,vp:"7"})).toEqual([buster,delta]);
    expect(filterCards([buster,delta],{...emptyFilters,timeline:"3"})).toEqual([buster]);
    expect(filterCards([buster,delta],{...emptyFilters,hp:"12",vp:"7",timeline:"3",faction:"Z.A.F.T.",set:buster.set!})).toEqual([buster]);
    expect(filterCards([buster,delta],{...emptyFilters,hp:"11",timeline:"3"})).toEqual([]);
    const tactic=cards.find(card=>card.kind === "tactics")!;
    expect(filterCards([tactic],{...emptyFilters,hp:"12"})).toEqual([]);
  });
  it("conserva gli zeri nella fonte, confronta i numeri e distingue zero da dato mancante", () => {
    // Synthetic software-only fixtures; never included in the game catalog.
    const zero={...buster,id:"TEST-ONLY-ZERO",stats:{HP:0,VP:"07",Timeline:"03"}};
    const unknown={...buster,id:"TEST-ONLY-UNKNOWN",stats:{HP:null,VP:"7",Timeline:""}};
    expect(filterCards([zero,unknown],{...emptyFilters,hp:"0"})).toEqual([zero]);
    expect(filterCards([zero,unknown],{...emptyFilters,hp:MISSING_STAT})).toEqual([unknown]);
    expect(statFilterOptions([zero,unknown],"VP")).toEqual(["7"]);
    expect(statFilterOptions([zero,unknown],"HP")).toEqual(["0",MISSING_STAT]);
    expect(statFilterValue("SP")).toBe("SP");
    expect(statFilterValue("0x10")).toBe("0x10");
    expect(buster.stats.VP).toBe("07");
  });
  it("mostra i tre valori come controlli filtro accessibili senza cambiare il testo della fonte", () => {
    const html=renderToStaticMarkup(<CardStats card={buster} filters={{...emptyFilters,vp:"7"}} onFilter={()=>{}}/>);
    expect(html).toContain('aria-label="Filtra per HP: 12"');
    expect(html).toContain('aria-label="Filtra per VP: 07" aria-pressed="true"');
    expect(html).toContain('aria-label="Filtra per Timeline: 03"');
  });
});

describe("DEMO nei set", () => {
  it("include DEMO nelle opzioni Set sia per unità sia per tattiche, senza alterare i JSON", () => {
    for (const kind of ["unit","tactics"] as const) {
      const real=cards.filter(card=>card.kind === kind);
      expect(real.some(card=>card.isDemo)).toBe(false);
      const catalog=[...real,{...real[0],id:`TEST-ONLY-DEMO-${kind}`,isDemo:true}];
      expect(filterOptions(catalog,"set")).toContain(DEMO_SET);
      const original=JSON.stringify(catalog);
      const result=filterCards(catalog,{...emptyFilters,set:DEMO_SET});
      expect(result.length).toBeGreaterThan(0);
      expect(result.every(card=>card.isDemo)).toBe(true);
      expect(JSON.stringify(catalog)).toBe(original);
    }
  });
  it("riconosce anche un set Demo inserito manualmente e mantiene i filtri dei set normali", () => {
    const manual={...buster,id:"TEST-ONLY-DEMO",isDemo:false,set:"Demo"};
    expect(filterOptions([manual],"set")).toEqual([DEMO_SET]);
    expect(filterCards([buster,manual],{...emptyFilters,set:DEMO_SET})).toEqual([manual]);
    expect(filterCards([buster,manual],{...emptyFilters,set:buster.set!})).toEqual([buster]);
  });
  it("rimuove il selettore versioni e offre i tre filtri soltanto alle unità", () => {
    const props={onDetails:()=>{},onGuide:()=>{}};
    const units=renderToStaticMarkup(<CatalogBrowser {...props} cards={cards} kind="unit"/>);
    const tactics=renderToStaticMarkup(<CatalogBrowser {...props} cards={cards} kind="tactics"/>);
    for (const html of [units,tactics]) {
      expect(html).not.toContain("Tutte le versioni");
      expect(html).not.toContain("Versione della fonte");
      expect(html).not.toContain("DEMO</option>");
    }
    expect(units).toContain('aria-label="Filtri statistiche"');
    expect(tactics).not.toContain('aria-label="Filtri statistiche"');
  });
});
