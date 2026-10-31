import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import {
  cardAffiliations,
  isGenericTactic,
} from "../src/domain/card-affiliations";
import {
  emptyFilters,
  filterCards,
  filterOptions,
} from "../src/domain/catalog";
import Catalog, {
  CardDetails,
  CatalogBrowser,
} from "../src/components/Catalog";
import { CardFaction } from "../src/components/CardFaction";
import { splitFactions } from "../src/domain/factions";
import { factionKey } from "../src/domain/factions";
import { parseFragment } from "parse5";

const card = (code: string) => cards.find((item) => item.code === code)!;
const tactics = cards.filter((item) => item.kind === "tactics");
const byFaction = (faction: string) =>
  filterCards(tactics, { ...emptyFilters, faction }, cards).map(
    (item) => item.code,
  );
const callbacks = { onDetails: () => {}, onGuide: () => {} };

describe("complete printed unit tags", () => {
  it("shows every recorded tag on all 15 units exactly once without changing source data", () => {
    const units = cards.filter((item) => item.kind === "unit");
    const original = JSON.stringify(units);
    expect(units).toHaveLength(15);
    function text(node: any): string {
      if (
        node.attrs?.some(
          (attr: any) => attr.name === "class" && attr.value === "sr-only",
        )
      )
        return "";
      return node.nodeName === "#text"
        ? node.value
        : (node.childNodes ?? []).map(text).join("");
    }
    for (const unit of units) {
      const html = renderToStaticMarkup(<CardFaction card={unit} />);
      const wrapper = parseFragment(html).childNodes[0] as any;
      const shown = wrapper.childNodes
        .map(text)
        .filter(Boolean)
        .map(factionKey);
      const recorded = [
        ...unit.traits,
        ...splitFactions(unit.faction),
        unit.metadata?.["Signature Tag"] ?? "",
      ]
        .filter((value) => value.trim())
        .map(factionKey);
      expect(new Set(shown), unit.code ?? unit.id).toEqual(new Set(recorded));
      expect(shown.length).toBe(new Set(shown).size);
    }
    expect(JSON.stringify(units)).toBe(original);
  });
  it("shows Char Aznable as a trait alongside Fast Encounter and Zeon and filters by pilot", () => {
    const zaku = card("ST01-U04");
    expect(cardAffiliations(zaku)).toEqual([
      { name: "Zeon", kind: "faction" },
      { name: "Fast Encounter", kind: "signature" },
      { name: "Char Aznable", kind: "trait" },
    ]);
    const html = renderToStaticMarkup(
      <CardFaction
        card={zaku}
        onFilter={() => {}}
        selectedFaction="char aznable"
      />,
    );
    expect(html).toContain(
      'aria-label="Filter by trait: Char Aznable" aria-pressed="true"',
    );
    expect(filterOptions([zaku], "faction")).toContain("Char Aznable");
    expect(
      filterCards(cards, { ...emptyFilters, faction: "Char Aznable" }).map(
        (item) => item.code,
      ),
    ).toEqual(["ST01-U04"]);
  });
  it("includes non-pilot traits such as Mass Produced while preserving tactics’ own printed badges", () => {
    const torohachi = card("EX01-U02");
    expect(cardAffiliations(torohachi)).toContainEqual({
      name: "Mass Produced",
      kind: "trait",
    });
    expect(
      filterCards(cards, { ...emptyFilters, faction: "Mass Produced" }).map(
        (item) => item.code,
      ),
    ).toEqual(["EX01-U02"]);
    expect(cardAffiliations(card("ST01-T10"))).toEqual([
      { name: "Fast Encounter", kind: "signature" },
    ]);
    expect(cardAffiliations(card("PA01-T02"))).toEqual([
      { name: "In Position", kind: "signature" },
    ]);
  });
});

describe("combined factions and Signature Tags", () => {
  it("shows only each tactic’s printed requirements across the complete catalog", () => {
    const original = JSON.stringify(tactics);
    for (const tactic of tactics) {
      const html = renderToStaticMarkup(<CardFaction card={tactic} />);
      const signature = tactic.metadata?.["Signature Tag"]?.trim();
      const factions = splitFactions(tactic.faction);
      const expected = factions.length + (signature ? 1 : 0) || 1;
      expect(
        html.match(/class="card-faction"/g),
        tactic.code ?? tactic.id,
      ).toHaveLength(expected);
      if (signature && !factions.length) {
        expect(html).toContain("Signature Tag: ");
        expect(html).not.toContain(">Faction: ");
      }
    }
    expect(JSON.stringify(tactics)).toBe(original);
  });
  it("fixes Bit Assault and All In badges in both catalog cards and expanded details while retaining faction search", () => {
    for (const [code, signature, inferredFaction] of [
      ["EX02-T01", "Protective Heroine", "Asticassia"],
      ["PA01-T02", "In Position", "Earth Federation"],
    ]) {
      const tactic = card(code);
      expect(tactic.faction).toBeNull();
      expect(cardAffiliations(tactic)).toEqual([
        { name: signature, kind: "signature" },
      ]);
      const badge = renderToStaticMarkup(
        <CardFaction card={tactic} onFilter={() => {}} />,
      );
      expect(badge).toContain(`Filter by signature: ${signature}`);
      expect(badge).not.toContain(inferredFaction);
      const details = renderToStaticMarkup(
        <CardDetails card={tactic} catalog={cards} onClose={() => {}} />,
      );
      expect(details).not.toContain(">Faction: ");
      expect(details).toContain(signature);
      expect(byFaction(inferredFaction)).toContain(code);
    }
  });
  it("finds Signature tactics through their unit faction without altering source data", () => {
    const original = JSON.stringify(cards);
    expect(card("ST01-T12").faction).toBeNull();
    expect(byFaction("Gjallarhorn")).toContain("ST01-T12");
    expect(byFaction("Gjallarhorn")).not.toContain("ST01-T01");
    expect(byFaction("Earth Federation")).toEqual(
      expect.arrayContaining(["ST01-T01", "PA01-T01", "EX01-T01"]),
    );
    expect(byFaction("Londo Bell")).toContain("EX01-T03");
    expect(JSON.stringify(cards)).toBe(original);
  });
  it("filters exact Signature Tags independently from shared factions and normalizes their spelling", () => {
    expect(byFaction("  COLD   JUSTICE ")).toEqual(["ST01-T12"]);
    expect(byFaction("Legendary Hero")).toEqual(["ST01-T01"]);
    expect(byFaction("Elite Mobile Suit")).toEqual(["PA01-T01"]);
    expect(
      filterCards(
        cards.filter((item) => item.kind === "unit"),
        { ...emptyFilters, faction: "Cold Justice" },
      ).map((item) => item.code),
    ).toEqual(["ST01-U06"]);
  });
  it("builds options from the visible cards using the complete unit context", () => {
    expect(filterOptions([card("ST01-T12")], "faction", cards)).toEqual([
      "Cold Justice",
      "Gjallarhorn",
    ]);
    expect(
      filterCards(
        [card("ST01-T12")],
        { ...emptyFilters, faction: "Gjallarhorn" },
        cards,
      ),
    ).toEqual([card("ST01-T12")]);
    const unmatched = {
      ...card("ST01-T12"),
      metadata: { "Signature Tag": "Unknown signature" },
    };
    expect(cardAffiliations(unmatched)).toEqual([
      { name: "Unknown signature", kind: "signature" },
    ]);
    expect(isGenericTactic(unmatched)).toBe(false);
  });
  it("shows clickable faction and Signature badges on units and tactics", () => {
    for (const item of [card("ST01-U06"), card("ST01-T12")]) {
      const html = renderToStaticMarkup(
        <CardFaction
          card={item}
          selectedFaction="cold justice"
          onFilter={() => {}}
        />,
      );
      if (item.kind === "unit")
        expect(html).toContain('aria-label="Filter by faction: Gjallarhorn"');
      else expect(html).not.toContain("Filter by faction: Gjallarhorn");
      expect(html).toContain(
        'aria-label="Filter by signature: Cold Justice" aria-pressed="true"',
      );
      expect(html).not.toContain("Faction not specified");
    }
  });
});

describe("Generic tactics and catalog actions", () => {
  it("offers Generic only for tactics without a faction or Signature Tag", () => {
    const generic = card("EX02-T09");
    expect(isGenericTactic(generic)).toBe(true);
    expect(isGenericTactic(card("ST01-T12"))).toBe(false);
    expect(isGenericTactic(card("EX02-T08"))).toBe(false);
    expect(
      isGenericTactic({ ...card("ST01-U06"), faction: null, metadata: {} }),
    ).toBe(false);
    expect(filterOptions(tactics, "faction", cards)).toContain("Generic");
    const result = filterCards(
      tactics,
      { ...emptyFilters, faction: "Generic" },
      cards,
    );
    expect(result.length).toBeGreaterThan(0);
    expect(result.every(isGenericTactic)).toBe(true);
  });
  it("replaces the missing-faction label and suppresses the generic warning badge while retaining detailed source notes", () => {
    const generic = card("EX02-T09");
    const html = renderToStaticMarkup(
      <CatalogBrowser {...callbacks} cards={[generic]} kind="tactics" />,
    );
    expect(html).toContain('aria-label="Filter by card type: Generic"');
    expect(html).not.toContain("Faction not specified");
    expect(html).not.toContain("INCOMPLETE / CONFLICTING DATA");
    const details = renderToStaticMarkup(
      <CardDetails card={generic} onClose={() => {}} />,
    );
    expect(details).toContain("Generic");
    expect(details).toContain("Source warnings");
    expect(details).not.toContain("INCOMPLETE / CONFLICTING DATA");
    expect(
      renderToStaticMarkup(
        <CatalogBrowser
          {...callbacks}
          cards={[card("ST01-T12")]}
          kind="tactics"
        />,
      ),
    ).toContain("INCOMPLETE / CONFLICTING DATA");
  });
  it("keeps public catalogs read-only and the builder Add action available", () => {
    for (const kind of ["unit", "tactics"] as const) {
      const html = renderToStaticMarkup(
        <Catalog {...callbacks} cards={cards} kind={kind} />,
      );
      expect(html).not.toMatch(/>Add<|Add to builder/);
    }
    expect(
      renderToStaticMarkup(
        <CatalogBrowser
          {...callbacks}
          cards={[card("ST01-U06")]}
          kind="unit"
          compact
          onAdd={() => {}}
        />,
      ),
    ).toContain("Add</button>");
  });
});
