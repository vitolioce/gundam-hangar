import { describe, expect, it } from "vitest";
import unitsSnapshot from "../data-sources/bandai-units-2026-10-29.json";
import tacticsSnapshot from "../data-sources/bandai-tactics-2026-10-29.json";
import identities from "../data-sources/bandai-identities-2026-10-29.json";
import imageManifest from "../data-sources/bandai-images-2026-10-29.json";
import { cards as fixtureCards } from "./fixtures/bandai";
import { importBandaiSnapshot, attachBandaiImages } from "../src/domain/bandai-import";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const officialUnits = importBandaiSnapshot(unitsSnapshot, "unit", identities.unit).cards;
const officialTactics = importBandaiSnapshot(tacticsSnapshot, "tactics", identities.tactics).cards;

describe("aggiornamento ufficiale Bandai", () => {
  it("rigenera solo le 60 schede ufficiali con immagini e ID stabili", () => {
    const regenerated = attachBandaiImages([...officialUnits, ...officialTactics], imageManifest);
    expect(regenerated).toEqual(fixtureCards);
    expect(regenerated.every(card=>card.source.kind === "official")).toBe(true);
    expect(officialUnits).toHaveLength(15);
    expect(officialTactics).toHaveLength(45);
  });
  it("corregge le armi dalla fonte ufficiale e conserva icone e provenienza", () => {
    const elite = officialUnits.find(card => card.code === "PA01-U01")!;
    expect(elite.id).toBe("wiki-unit-gundam-elite-mobile-suit");
    expect(elite.sections?.filter(section => section.category === "attack").map(section => section.name)).toEqual(["Beam Saber", "Beam Rifle"]);
    const gundam = officialUnits.find(card => card.code === "ST01-U01")!;
    expect(gundam.kind === "unit" && gundam.stats).toEqual({ HP: "15", VP: "8", Timeline: "2" });
    expect(gundam.sections?.find(section => section.name === "Frenzied Charge")?.text).toContain("[COMMAND] [ENERGY1]");
    expect(gundam.source.kind).toBe("official");
    expect(gundam.source.license).toBeUndefined();
    expect(gundam.series).toBeNull();
    expect(gundam.dataWarnings?.join(" ")).toContain("Range");
  });
  it("separa le varianti Demo omonime ed evita di dedurre timing e costi", () => {
    const crimson = officialTactics.find(card => card.code === "ST01-T10")!;
    expect(crimson.id).toBe("bandai-tactics-st01-t10");
    expect(crimson.isDemo).toBe(false);
    expect(officialTactics.find(card => card.id === "wiki-tactics-crimson-execution")).toBeUndefined();
    expect(officialTactics.filter(card=>card.name === "Crimson Execution")).toHaveLength(1);
    expect(crimson.kind === "tactics" && crimson.timing).toBeNull();
    expect(crimson.metadata?.TL).toBeUndefined();
    const epic = officialTactics.find(card => card.code === "ST01-T01")!;
    expect(epic.metadata?.Type).toBe("Attack");
    expect(epic.text).toContain("Beam Rifle");
    expect(epic.text).toContain("Critical [Damage +2].");
    expect(officialUnits.find(card => card.code === "EX02-U03")?.name).toBe("Darilbalde (Frontline Duelist)");
  });
  it("distribuisce tutti gli originali WebP e rifiuta manifest incompleti o scambiati", () => {
    for (const record of imageManifest.images) {
      const bytes = readFileSync(new URL(`../public${record.src}`, import.meta.url));
      expect(bytes.toString("ascii",0,4)).toBe("RIFF");
      expect(bytes.toString("ascii",8,12)).toBe("WEBP");
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(record.sha256);
    }
    const official=[...officialUnits,...officialTactics];
    expect(()=>attachBandaiImages(official,{...imageManifest,images:imageManifest.images.slice(1)})).toThrow("incompleto");
    expect(()=>attachBandaiImages(official,{...imageManifest,images:imageManifest.images.map((record,i)=>i===0?{...record,sourceUrl:imageManifest.images[1].sourceUrl}:record)})).toThrow("discordante");
  });
  it("rifiuta catture incomplete, duplicate o reindirizzate prima dell’importazione", () => {
    expect(() => importBandaiSnapshot({...unitsSnapshot, pages:unitsSnapshot.pages.slice(1)}, "unit", identities.unit)).toThrow("incompleta");
    expect(() => importBandaiSnapshot({...unitsSnapshot, pages:[...unitsSnapshot.pages, unitsSnapshot.pages[0]]}, "unit", identities.unit)).toThrow("duplicato");
    expect(() => importBandaiSnapshot({...unitsSnapshot, pages:[{...unitsSnapshot.pages[0], url:unitsSnapshot.sourceCategory}]}, "unit", identities.unit)).toThrow("URL dettaglio");
    expect(() => importBandaiSnapshot({...unitsSnapshot, pages:[{...unitsSnapshot.pages[0], html:"<main>errore</main>"}]}, "unit", identities.unit)).toThrow();
  });
});
