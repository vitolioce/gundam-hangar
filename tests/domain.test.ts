import { describe, expect, it } from "vitest";
import { buildSchema, catalogSchema, type Card } from "../src/domain/schemas";
import {
  cards,
  emptyFilters,
  filterCards,
  filterOptions,
} from "../src/domain/catalog";
import {
  cardMatchesBuild,
  createBuild,
  makeArchive,
  mergeArchive,
  parseArchive,
  setQuantity,
  totalCards,
} from "../src/domain/builds";
import { validateBuild } from "../src/domain/rules";
import {
  loadBuilds,
  saveBuilds,
  STORAGE_KEY,
  type StoragePort,
} from "../src/lib/storage";

// Fixture sintetica SOLO per test del software: non è una carta ufficiale e non viene inclusa nell'app.
const unit: Card = {
  id: "TEST-ONLY-UNIT",
  kind: "unit",
  name: "Unità test software",
  code: null,
  series: "TEST SERIES",
  faction: null,
  set: null,
  traits: ["test"],
  text: null,
  stats: {},
  source: {
    title: "Fixture di test, non ufficiale",
    url: "https://example.com/software-test",
    checkedAt: "2026-10-21",
  },
};
const tactics: Card = {
  ...unit,
  id: "TEST-ONLY-TACTICS",
  kind: "tactics",
  name: "Tattica test software",
  timing: null,
} as Card;
delete (tactics as unknown as Record<string, unknown>).stats;

describe("cataloghi", () => {
  it("carica il catalogo pubblicato valido con codici unici, senza fissare il numero delle future carte", () => {
    expect(catalogSchema.parse({schemaVersion:1,game:"gundam-assemble",cards}).cards).toEqual(cards);
    expect(cards.length).toBeGreaterThan(0);
    const codes=cards.map(card=>card.code?.trim().toUpperCase()).filter(Boolean);
    expect(new Set(codes).size).toBe(codes.length);
  });
  it("cerca senza distinzione di accenti e filtra su metadati verificati", () => {
    expect(
      filterCards([unit, tactics], { ...emptyFilters, query: "unita" }),
    ).toEqual([unit]);
    expect(
      filterCards([unit], { ...emptyFilters, faction: "non presente" }),
    ).toEqual([]);
    expect(filterOptions([unit, unit], "series")).toEqual(["TEST SERIES"]);
    expect(filterOptions([unit], "faction")).toEqual(["test"]);
  });
  it("rifiuta ID duplicati, TCG e carte senza fonte", () => {
    expect(() =>
      catalogSchema.parse({
        schemaVersion: 1,
        game: "gundam-assemble",
        cards: [unit, unit],
      }),
    ).toThrow();
    expect(() =>
      catalogSchema.parse({
        schemaVersion: 1,
        game: "gundam-card-game",
        cards: [],
      }),
    ).toThrow();
    expect(() =>
      catalogSchema.parse({
        schemaVersion: 1,
        game: "gundam-assemble",
        cards: [{ ...unit, source: null }],
      }),
    ).toThrow();
  });
});

describe("build e regole", () => {
  it("aggiunge, modifica e rimuove quantità senza mutare la build originale", () => {
    const original = createBuild("squad");
    const withUnit = setQuantity(original, unit.id, 2);
    expect(original.entries).toEqual([]);
    expect(totalCards(withUnit)).toBe(2);
    expect(setQuantity(withUnit, unit.id, 0).entries).toEqual([]);
    expect(() => setQuantity(withUnit, unit.id, -1)).toThrow();
    expect(() => setQuantity(withUnit, unit.id, 1.5)).toThrow();
    expect(() => setQuantity(withUnit, unit.id, 10000)).toThrow();
  });
  it("distingue i tipi e applica il limite ufficiale delle copie unità", () => {
    expect(cardMatchesBuild(unit, "squad")).toBe(true);
    expect(cardMatchesBuild(tactics, "deck")).toBe(true);
    const build = setQuantity(createBuild("squad"), unit.id, 5);
    expect(
      validateBuild(build, [unit]).some((issue) => issue.severity === "error"),
    ).toBe(true);
    expect(validateBuild(build, [unit]).some(issue => issue.message.includes("Mass Produced"))).toBe(true);
  });
  it("rileva carte del tipo errato e conserva riferimenti non risolti", () => {
    const build = setQuantity(createBuild("deck"), unit.id, 1);
    expect(
      validateBuild(build, [unit]).some((issue) => issue.severity === "error"),
    ).toBe(true);
    expect(validateBuild(build, []).some(issue => issue.message.includes("Reference preserved"))).toBe(true);
    expect(build.entries[0].cardId).toBe(unit.id);
  });
});

describe("import/export", () => {
  it("completa un roundtrip con note e riferimenti sconosciuti", () => {
    const build = {
      ...setQuantity(createBuild("deck"), "unknown-card-id", 3),
      notes: "Note personali\nSeconda riga",
    };
    expect(parseArchive(JSON.stringify(makeArchive([build]))).builds).toEqual([
      build,
    ]);
  });
  it("importa come copia e non sovrascrive ID già esistenti", () => {
    const build = createBuild("squad");
    const merged = mergeArchive([build], makeArchive([build]));
    expect(merged).toHaveLength(2);
    expect(merged[0].id).not.toBe(build.id);
    expect(merged[1]).toEqual(build);
  });
  it("rifiuta file corrotti, versioni sconosciute, quantità errate e riferimenti duplicati", () => {
    expect(() => parseArchive("not json")).toThrow("Invalid HANGAR JSON");
    expect(() =>
      parseArchive(
        JSON.stringify({
          schemaVersion: 2,
          game: "gundam-assemble",
          builds: [],
        }),
      ),
    ).toThrow();
    const build = createBuild("squad");
    expect(() =>
      buildSchema.parse({ ...build, entries: [{ cardId: "x", quantity: 0 }] }),
    ).toThrow();
    expect(() =>
      buildSchema.parse({
        ...build,
        entries: [
          { cardId: "x", quantity: 1 },
          { cardId: "x", quantity: 2 },
        ],
      }),
    ).toThrow();
    expect(() => parseArchive(" ".repeat(2_000_001))).toThrow(
      "File too large",
    );
  });
  it("rifiuta import oltre la capienza tecnica senza cambiare i dati", () => {
    const existing = Array.from({ length: 500 }, () => createBuild("deck"));
    expect(() =>
      mergeArchive(existing, makeArchive([createBuild("deck")])),
    ).toThrow("Archive full");
    expect(existing).toHaveLength(500);
  });
});

describe("persistenza", () => {
  function memoryStorage(): StoragePort {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => {
        memory.set(key, value);
      },
    };
  }
  it("salva e carica un archivio versionato", () => {
    const storage = memoryStorage();
    expect(loadBuilds(storage)).toEqual([]);
    const builds = [createBuild("squad")];
    saveBuilds(storage, builds);
    expect(loadBuilds(storage)).toEqual(builds);
  });
  it("non sovrascrive dati corrotti durante la lettura", () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, "{broken");
    expect(() => loadBuilds(storage)).toThrow();
    expect(storage.getItem(STORAGE_KEY)).toBe("{broken");
  });
  it("non salva un archivio troppo grande per essere ricaricato o reimportato", () => {
    const storage = memoryStorage();
    const original = [createBuild("squad")];
    saveBuilds(storage, original);
    const oversized = Array.from({ length: 220 }, () => ({
      ...createBuild("deck"),
      notes: "x".repeat(10000),
    }));
    expect(() => saveBuilds(storage, oversized)).toThrow(
      "Archive too large",
    );
    expect(loadBuilds(storage)).toEqual(original);
  });
  it("propaga errori di quota o accesso", () => {
    const storage: StoragePort = {
      getItem() {
        throw new Error("Access denied");
      },
      setItem() {
        throw new Error("Quota exceeded");
      },
    };
    expect(() => loadBuilds(storage)).toThrow("Access denied");
    expect(() => saveBuilds(storage, [])).toThrow("Quota exceeded");
  });
});
