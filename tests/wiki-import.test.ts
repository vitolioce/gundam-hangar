import { describe, expect, it } from "vitest";
import unitsSnapshot from "../data-sources/wiki-units-2026-10-24.json";
import tacticsSnapshot from "../data-sources/wiki-tactics-2026-10-24.json";
import { importWikiSnapshot, wikiCardId } from "../src/domain/wiki-import";
import { emptyFilters, filterCards } from "../src/domain/catalog";

// Verify the historical wiki import independently of subsequent official updates.
const unitDataWiki = importWikiSnapshot(unitsSnapshot, "unit");
const tacticsDataWiki = importWikiSnapshot(tacticsSnapshot, "tactics");
const cards = [...unitDataWiki.cards, ...tacticsDataWiki.cards];

describe("importazione wiki offline", () => {
  it("legge le catture storiche separatamente dal catalogo pubblicato", () => {
    expect(unitDataWiki.cards).toHaveLength(29);
    expect(tacticsDataWiki.cards).toHaveLength(64);
  });
  it("non mescola statistiche e attacchi tra Zeong e il rinvio Zeong Head", () => {
    const zeong = cards.find(
      (card) => card.name === "Zeong (Zeon's Final Weapon)",
    );
    const head = cards.find(
      (card) => card.name === "Zeong Head (Zeon's Final Weapon)",
    );
    expect(zeong?.kind === "unit" && zeong.stats).toEqual({
      HP: null,
      VP: "09",
      Timeline: "01",
    });
    expect(head?.kind === "unit" && head.stats).toEqual({
      HP: "3",
      VP: "9",
      Timeline: null,
    });
    expect(zeong?.id).not.toBe(head?.id);
    expect(
      zeong?.sections?.some((section) => section.name === "Heat Hawk"),
    ).toBe(false);
    expect(head?.dataWarnings?.join(" ")).toContain(
      "Head Mega Particle Cannon",
    );
  });
  it("conserva discrepanze e segnaposti senza inventare correzioni", () => {
    const elite = cards.find(
      (card) => card.name === "Gundam (Elite Mobile Suit)",
    );
    expect(
      elite?.sections
        ?.filter((section) => section.category === "attack")
        .map((section) => section.name),
    ).toEqual(["Beam Saber", "Beam Saber"]);
    expect(elite?.dataWarnings?.join(" ")).toContain("Beam Rifle");
    const zeong = cards.find(
      (card) => card.name === "Zeong (Zeon's Final Weapon)",
    );
    expect(zeong?.sections?.some((section) => section.name === "xx")).toBe(
      false,
    );
    expect(zeong?.dataWarnings?.join(" ")).toContain("segnaposto");
  });
  it("mantiene valori e icone delle tabelle senza perdere costo o timing", () => {
    const char = cards.find(
      (card) => card.name === "Char's Zaku II (Fast Encounter)",
    );
    const heatHawk = char?.sections?.find(
      (section) => section.name === "Heat Hawk",
    );
    expect(heatHawk?.text).toContain(
      "Timeline Cost | 2 | Range | 1 | Strength | 4",
    );
    expect(
      char?.sections?.find((section) => section.name === "Checkmate")?.text,
    ).toContain("Icon energy1.png");
    expect(char?.metadata?.Model).toBe("MS-06S");
    expect(char?.code).toBeNull();
  });
  it("non trasforma Type in timing e non perde i valori zero delle tattiche", () => {
    const lastShooting = cards.find((card) => card.name === "Last Shooting");
    expect(lastShooting?.metadata?.TL).toBe("0");
    expect(lastShooting?.kind === "tactics" && lastShooting.timing).toBeNull();
    expect(lastShooting?.metadata?.Type).toBe("Response");
  });
  it("separa Demo da altre varianti e rende ricercabili armi e piloti", () => {
    const demos = filterCards(cards, { ...emptyFilters, set: "DEMO" });
    expect(demos.length).toBeGreaterThan(0);
    expect(demos.every((card) => card.isDemo)).toBe(true);
    const attacks = filterCards(cards, {
      ...emptyFilters,
      tacticsType: "Attack",
    });
    expect(attacks.length).toBeGreaterThan(0);
    expect(
      attacks.every(
        (card) => card.kind === "tactics" && card.metadata?.Type === "Attack",
      ),
    ).toBe(true);
    expect(
      filterCards(cards, { ...emptyFilters, query: "Mikazuki Augus" }).some(
        (card) => card.name === "Gundam Barbatos Lupus Rex (Final Stand)",
      ),
    ).toBe(true);
    expect(
      filterCards(cards, { ...emptyFilters, query: "Long-Range Sensors" }).some(
        (card) => card.name === "Buster Gundam (Long Shot)",
      ),
    ).toBe(true);
  });
  it("mantiene ID stabili e attribuzione senza dedurre codici ufficiali", () => {
    expect(new Set(cards.map((card) => card.id)).size).toBe(93);
    expect(
      cards.every(
        (card) =>
          card.code === null &&
          card.source.license?.name === "CC BY-SA 4.0" &&
          card.source.historyUrl,
      ),
    ).toBe(true);
    expect(
      wikiCardId(
        "https://gundamassemble.wiki.gg/wiki/Char%27s_Zaku_II_(Demo)",
        "unit",
      ),
    ).toBe("wiki-unit-char-s-zaku-ii-demo");
  });
  it("rifiuta raccolte incomplete prima di generare dati", () => {
    expect(() =>
      importWikiSnapshot(
        { ...unitsSnapshot, pages: unitsSnapshot.pages.slice(1) },
        "unit",
      ),
    ).toThrow("Scansione incompleta");
    expect(() =>
      importWikiSnapshot(
        { ...tacticsSnapshot, errors: ["errore rete"] },
        "tactics",
      ),
    ).toThrow("Scansione incompleta");
  });
});
