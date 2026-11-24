import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import App from "../src/components/App";
import { NextNavigation } from "../src/components/NextNavigation";
import { WorkspacePresentation } from "../src/components/WorkspacePresentation";
import { createBuild, makeArchive, setQuantity } from "../src/domain/builds";
import { emptyCatalogEdits } from "../src/domain/catalog-editor";
import { createMatch, matchFile } from "../src/domain/match";
import { builderSelectionFromHash, builderSelectionHash, summaryHash, workspaceLocation } from "../src/domain/navigation";
import { CATALOG_STORAGE_KEY, loadCatalogEdits } from "../src/lib/catalog-storage";
import { MATCH_HISTORY_KEY, loadMatchHistory } from "../src/lib/match-history";
import { MATCH_STORAGE_KEY } from "../src/lib/match-storage";
import { STORAGE_KEY, loadBuilds, saveBuilds } from "../src/lib/storage";
import { readStorageSnapshot, StaleStorageSnapshot, writeStorageSnapshot } from "../src/lib/storage-snapshot";
import { cards } from "./fixtures/bandai";

describe("compatibilità tra le interfacce", () => {
  it.each(["", "/old", "/next", "/old-style"] as const)("conserva i riferimenti storici sotto %s", prefix => {
    const hash = summaryHash("old/id with spaces");
    const target = { view: "summary", buildId: "old/id with spaces", href: `${prefix}/build-summary${hash}` };
    expect(workspaceLocation(`${prefix}/`, hash, false, prefix)).toEqual(target);
    expect(workspaceLocation(`${prefix}/build-summary/`, hash, false, prefix)).toEqual(target);
    expect(workspaceLocation(`${prefix}/`, "#deck", false, prefix).href).toBe(`${prefix}/deck-builder`);
    expect(workspaceLocation(`${prefix}/admin`, "", false, prefix).view).toBe("overview");
  });

  it("rende cinque destinazioni e indica Catalog anche nella sezione Tactics Cards", () => {
    const markup = renderToStaticMarkup(
      <WorkspacePresentation.Provider value={{ modern: true, prefix: "" }}>
        <NextNavigation view="tactics" navigate={() => {}} />
      </WorkspacePresentation.Provider>,
    );
    const nav = parseFragment(markup).childNodes[0];
    expect("childNodes" in nav && nav.childNodes).toHaveLength(5);
    expect(markup).toContain('href="/tactics-cards" aria-current="page"');
    expect([...markup.matchAll(/<span>([^<]+)<\/span>/g)].map(match => match[1]))
      .toEqual(["Home", "Catalog", "Builder", "Archive", "Intelligence Engine"]);
  });

  it("mantiene Archive attivo nel riepilogo e colloca More nell’header", () => {
    const markup = renderToStaticMarkup(<App initialView="summary" />);
    expect(markup).toContain('href="/my-archive" aria-current="true"');
    expect(markup).toMatch(/<header class="next-header">.*aria-haspopup="dialog" aria-expanded="false".*<span>More<\/span>.*<\/header>/);
  });

  it("espone il passaggio bidirezionale soltanto nel footer", () => {
    const current = renderToStaticMarkup(<App initialView="units" />);
    const classic = renderToStaticMarkup(<App initialView="tactics" prefix="/old" />);
    expect(current).toMatch(/<footer[^]*href="\/old"[^]*Classic Interface[^]*<\/footer>/);
    expect(classic).toMatch(/<footer[^]*href="\/"[^]*Switch to New Interface[^]*<\/footer>/);
    expect((current.match(/class="interface-switch"/g) ?? []).length).toBe(1);
    expect((classic.match(/class="interface-switch"/g) ?? []).length).toBe(1);
  });

  it("rende Cyberpunk predefinito e conserva il classico sotto /old senza inviti Beta", () => {
    const classic = renderToStaticMarkup(<App prefix="/old" />);
    const current = renderToStaticMarkup(<App />);
    expect(current).not.toContain('class="next-beta"');
    expect(classic).not.toContain('class="classic-beta-invite"');
    expect(current).toContain('alt="Gundam Hangar"');
    expect(current).toContain('class="next-home-brand-art"');
    expect(classic).not.toContain('class="next-brand-logo"');
    expect(classic).toContain('href="/old/unit-cards"');
    expect(classic).toContain('href="/old/battle-companion"');
  });

  it("rifiuta scritture da una scheda con un archivio superato", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };
    const stale = readStorageSnapshot(storage, [STORAGE_KEY]);
    const first = createBuild("squad");
    const { snapshot } = writeStorageSnapshot(storage, stale, port => saveBuilds(port, [first]));
    const original = storage.getItem(STORAGE_KEY);
    expect(() => writeStorageSnapshot(storage, stale, port => saveBuilds(port, []))).toThrow(StaleStorageSnapshot);
    expect(storage.getItem(STORAGE_KEY)).toBe(original);
    const second = createBuild("squad");
    writeStorageSnapshot(storage, snapshot, port => saveBuilds(port, [second, first]));
    expect(loadBuilds(storage)).toEqual([second, first]);
  });

  it("trasferisce gli ID locali nel frammento senza inserirli nell’URL inviato al server", () => {
    const destination = new URL(`/next/deck-builder${builderSelectionHash("old id/1", "squad&2")}`, "https://hangar.example");
    expect(destination.search).toBe("");
    expect(builderSelectionFromHash(destination.hash)).toEqual({ buildId: "old id/1", squadId: "squad&2" });
    expect(builderSelectionFromHash("#main-content")).toBeUndefined();
  });

  it("legge archivio v1, partita singola e modifiche al catalogo senza alcuna riscrittura", () => {
    const unit = cards.find(card => card.kind === "unit" && card.code === "ST01-U01")!;
    const { squadSize, phases, ...legacySquad } = setQuantity(createBuild("squad"), unit.id, 1);
    const removedCardReference = { cardId: "retired-card", quantity: 1 };
    const squad = { ...legacySquad, entries: [...legacySquad.entries, removedCardReference] };
    const deck = { ...createBuild("deck"), squadId: squad.id };
    const match = createMatch(legacySquad, cards, { name: "Saved battle" });
    const values = new Map([
      [STORAGE_KEY, JSON.stringify(makeArchive([squad, deck]))],
      [MATCH_STORAGE_KEY, JSON.stringify({ ...matchFile(match), undo: [match] })],
      [CATALOG_STORAGE_KEY, JSON.stringify(emptyCatalogEdits())],
    ]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: () => { throw new Error("Unexpected write while opening the workspace"); },
    };
    expect(loadBuilds(storage)).toEqual([squad, deck]);
    expect(loadMatchHistory(storage)).toMatchObject({ activeId: match.id, records: [{ match, undo: [match] }] });
    expect(loadCatalogEdits(storage)).toEqual(emptyCatalogEdits());
    expect(values.has(MATCH_HISTORY_KEY)).toBe(false);
  });
});
