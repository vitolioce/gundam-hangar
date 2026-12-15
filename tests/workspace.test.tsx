import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import { cards } from "./fixtures/bandai";
import { CardFaction } from "../src/components/CardFaction";
import { CardDetails, CatalogBrowser } from "../src/components/Catalog";
import { weaponEffectText } from "../src/components/CatalogUnitWeapons";
import Builder from "../src/components/Builder";
import Sidebar from "../src/components/Sidebar";
import { createBuild, setQuantity } from "../src/domain/builds";
import { canCreateDeck, unitTactics } from "../src/domain/rules";
const card = (code: string) => cards.find((item) => item.code === code)!;
const callbacks = {
  onOpen: () => {},
  onChange: () => {},
  onCreate: () => {},
  onGuide: () => {},
  onDetails: () => {},
};

describe("unit faction badge filters", () => {
  it("exposes a separate toggle per faction and keeps passive badges in details", () => {
    const unit = card("EX01-U03");
    const html = renderToStaticMarkup(
      <CardFaction
        card={unit}
        selectedFaction=" londo bell "
        onFilter={() => {}}
      />,
    );
    expect(html).toContain(
      'aria-label="Filter by faction: Earth Federation" aria-pressed="false"',
    );
    expect(html).toContain(
      'aria-label="Filter by faction: Londo Bell" aria-pressed="true"',
    );
    expect(renderToStaticMarkup(<CardFaction card={unit} />)).not.toContain(
      "<button",
    );
  });
  it("keeps filter buttons outside the card detail button", () => {
    const html = renderToStaticMarkup(
      <CatalogBrowser
        cards={[card("EX01-U03")]}
        kind="unit"
        onDetails={() => {}}
        onGuide={() => {}}
      />,
    );
    const tree = parseFragment(html);
    let toggles = 0;
    function visit(node: any, insideButton = false) {
      const button = node.tagName === "button";
      const label =
        node.attrs?.find((attr: any) => attr.name === "aria-label")?.value ??
        "";
      if (label.startsWith("Filter by faction:")) {
        toggles++;
        expect(insideButton).toBe(false);
      }
      for (const child of node.childNodes ?? [])
        visit(child, insideButton || button);
    }
    visit(tree);
    expect(toggles).toBe(2);
  });
});

describe("tactics in unit details", () => {
  it("uses exact Signature titles for two units named Gundam and separates shared trait cards", () => {
    const hero = unitTactics(card("ST01-U01"), cards);
    const elite = unitTactics(card("PA01-U01"), cards);
    expect(hero.exclusive.map((item) => item.code)).toEqual(["ST01-T01"]);
    expect(elite.exclusive.map((item) => item.code)).toEqual(["PA01-T01"]);
    expect(hero.shared.map((item) => item.code)).toContain("PA01-T04");
    expect(hero.shared.map((item) => item.code)).not.toContain("ST01-T09");
    expect(
      unitTactics({ ...card("ST01-U01"), metadata: {} }, cards).exclusive,
    ).toEqual([]);
  });
  it("shows exclusive artwork and lets the user open a tactic without another nested dialog", () => {
    const html = renderToStaticMarkup(
      <CardDetails
        card={card("PA01-U01")}
        catalog={cards}
        onClose={() => {}}
        onRelatedDetails={() => {}}
      />,
    );
    expect(html).toContain("Exclusive Signature tactics");
    expect(html).toContain("Protective Shot");
    expect(html).toContain("/images/bandai/hd/pa01-t01.webp");
    expect(html).toContain("Epic Shot");
    expect(html).toContain("Requires Signature Tag: ");
    expect(html).toContain("Shared faction and trait tactics");
    expect(html.match(/<dialog/g)).toHaveLength(1);
    const tactic = renderToStaticMarkup(
      <CardDetails
        card={card("PA01-T01")}
        onClose={() => {}}
        onBackToUnit={() => {}}
      />,
    );
    expect(tactic).toContain("Back to unit");
    expect(tactic).not.toContain("Exclusive Signature tactics");
  });
  it("ends a focused catalog unit detail at its exclusive Signature and shows the effect inline", () => {
    const html = renderToStaticMarkup(<CardDetails card={card("EX01-U03")} catalog={cards} focusedUnitDetails onClose={() => {}} onRelatedDetails={() => {}} />);
    expect(html).toContain("detail-stat-grid--focused");
    expect(html).toContain("Swift Appropriation");
    expect(html).toContain("Delta Plus takes [Energy 1]");
    expect(html).not.toContain("Shared faction and trait tactics");
    expect(html).not.toContain("Other Signature tactics in these factions");
    expect(html).not.toContain("card-reference-details");
    expect(html.match(/Twin-Barreled Grenade Launcher/g)).toHaveLength(1);
    expect(weaponEffectText("Beam Rifle", "Beam Rifle\r\nEffect: Beam Rifle damage.")).toBe("Effect: Beam Rifle damage.");
    expect(weaponEffectText("Beam Rifle", "Another heading\nEffect remains.")).toBe("Another heading\nEffect remains.");
  });
  it("shows all Londo Bell cards for Delta Plus without treating another unit’s Signature as unlocked", () => {
    const delta = card("EX01-U03");
    const related = unitTactics(delta, cards);
    expect(related.exclusive.map(item => item.code)).toEqual(["EX01-T03"]);
    expect(related.shared.map(item => item.code)).toEqual(expect.arrayContaining([
      "EX01-T04", "EX01-T05", "EX01-T06", "EX01-T07", "EX01-T08",
    ]));
    expect(related.factionSignatures.map(item => item.code)).toContain("EX01-T01");
    expect(related.shared.map(item => item.code)).not.toContain("EX01-T01");
    const html = renderToStaticMarkup(<CardDetails card={delta} catalog={cards} onClose={() => {}} onRelatedDetails={() => {}}/>);
    for (const code of ["EX01-T01", "EX01-T03", "EX01-T04", "EX01-T05", "EX01-T06", "EX01-T07", "EX01-T08"])
      expect(html).toContain(card(code).name);
    const tree = parseFragment(html);
    function visit(node: any, collapsed = false) {
      const hidden = collapsed || (node.tagName === "details" && !node.attrs?.some((attr: any) => attr.name === "open"));
      if (node.attrs?.some((attr: any) => attr.name === "aria-label" && attr.value === "Shared faction and trait tactics")) expect(hidden).toBe(false);
      for (const child of node.childNodes ?? []) visit(child, hidden);
    }
    visit(tree);
  });
});

describe("single squad and tactics workspace", () => {
  it("requires at least one available unit before creating a deck", () => {
    const empty = createBuild("squad");
    expect(canCreateDeck(undefined, cards)).toBe(false);
    expect(canCreateDeck(empty, cards)).toBe(false);
    expect(canCreateDeck(setQuantity(empty, "unknown-unit", 1), cards)).toBe(
      false,
    );
    expect(
      canCreateDeck(setQuantity(empty, card("ST01-T01").id, 1), cards),
    ).toBe(false);
    expect(
      canCreateDeck(setQuantity(empty, card("ST01-U01").id, 1), cards),
    ).toBe(true);
    expect(
      canCreateDeck(
        setQuantity(createBuild("deck"), card("ST01-U01").id, 1),
        cards,
      ),
    ).toBe(false);
  });
  it("shows squad selection before deck creation and withholds the tactics catalog until creation", () => {
    const empty = createBuild("squad");
    const html = renderToStaticMarkup(
      <Builder
        {...callbacks}
        kind="deck"
        workspaceSquad={empty}
        cards={cards}
        builds={[empty]}
      />,
    );
    expect(html).toContain('aria-label="Builder sections"');
    expect(html).toContain("SQUAD &amp; TACTICS BUILDER");
    expect(html).toContain('id="linked-squad"');
    expect(html).toContain("Create linked deck");
    expect(html).toMatch(/<button\b[^>]*disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*Create linked deck/);
    expect(html).not.toContain('class="catalog-browser');
    const ready = setQuantity(empty, card("ST01-U01").id, 1);
    const available = renderToStaticMarkup(
      <Builder
        {...callbacks}
        kind="deck"
        workspaceSquad={ready}
        cards={cards}
        builds={[ready]}
      />,
    );
    expect(available).toContain(
      "Only generic tactics and cards unlocked by its units will appear.",
    );
    expect(available).not.toMatch(/<button\b[^>]*disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*Create linked deck/);
  });
  it("unlocks tactics with one unit in a three-unit squad and shows the current deck count", () => {
    const squad = {
      ...setQuantity(createBuild("squad"), card("ST01-U01").id, 1),
      scenario: { name: "Three units", unitCount: 3, phases: 2 },
    };
    const deck = { ...createBuild("deck"), squadId: squad.id };
    const html = renderToStaticMarkup(
      <Builder {...callbacks} kind="squad" build={squad} workspaceDeck={deck}
        cards={cards} builds={[squad, deck]} />,
    );
    expect(html).toContain("1 unit selected");
    expect(html).toContain("0 / 9 cards");
    expect(html).not.toContain("1. Squad");
    expect(html).not.toContain("2. Tactics");
    expect(html).not.toMatch(/<button\b[^>]*disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*<span>Tactics<\/span>/);
  });
  it("shows a single builder navigation item and marks it active in either step", () => {
    for (const view of ["squad", "deck"] as const) {
      const html = renderToStaticMarkup(
        <Sidebar
          view={view}
          count={0}
          navigate={() => {}}
          adminEnabled={false}
        />,
      );
      expect(html).toContain(
        'href="/squad-builder" class="nav-item active" aria-current="page"',
      );
      expect(html).not.toContain('href="/deck-builder"');
    }
  });
});

