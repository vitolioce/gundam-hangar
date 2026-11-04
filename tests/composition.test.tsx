import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import {
  createBuild,
  linkedBuilds,
  makeArchive,
  mergeArchive,
  parseArchive,
  setQuantity,
  totalCards,
} from "../src/domain/builds";
import {
  additionIssue,
  requiredDeckSize,
  tacticsEligibility,
  validateBuild,
} from "../src/domain/rules";
import { buildSchema, type Build, type Card } from "../src/domain/schemas";
import Builder from "../src/components/Builder";
import { CatalogBrowser, CardDetails } from "../src/components/Catalog";
const card = (code: string) => cards.find((card) => card.code === code)!;
function squad(
  codes = ["ST01-U01", "ST01-U02", "ST01-U04"],
  phases = 2,
): Build {
  return {
    ...codes.reduce(
      (build, code) => setQuantity(build, card(code).id, 1),
      createBuild("squad"),
    ),
    scenario: { name: "Test scenario", unitCount: codes.length, phases },
  };
}
function deck(
  force: Build,
  codes = [
    "ST01-T01",
    "ST01-T02",
    "ST01-T10",
    "ST01-T04",
    "ST01-T05",
    "ST01-T06",
    "ST01-T07",
    "ST01-T08",
    "ST01-T09",
  ],
): Build {
  return {
    ...codes.reduce(
      (build, code) => setQuantity(build, card(code).id, 1),
      createBuild("deck"),
    ),
    squadId: force.id,
  };
}
const errors = (build: Build, catalog = cards, builds: Build[] = []) =>
  validateBuild(build, catalog, builds).filter(
    (issue) => issue.severity === "error",
  );

describe("Core Rulebook v1.0, pages 39–41", () => {
  it("accepts a mixed-faction scenario squad and its nine distinct eligible tactics", () => {
    const force = squad();
    const tactics = deck(force);
    expect(errors(force)).toEqual([]);
    expect(errors(tactics, cards, [force, tactics])).toEqual([]);
  });
  it("checks scenario size without inventing a fixed size or a VP cap", () => {
    const force = squad();
    expect(errors({ ...force, scenario: undefined })).toEqual([]);
    expect(
      errors({
        ...force,
        scenario: { name: "Five", phases: 2, unitCount: 5 },
      }).map((issue) => issue.message),
    ).toContain("Scenario requires 5 units; selected 3.");
    expect(
      errors(
        squad(["EX01-U02", "ST01-U01", "PA01-U01", "ST01-U02", "ST01-U03"]),
      ),
    ).toEqual([]);
  });
  it("allows different Gundam card numbers but rejects repeated non-Mass Produced numbers across IDs", () => {
    const force = squad(["ST01-U01", "PA01-U01"]);
    expect(errors(force)).toEqual([]);
    const alternate = { ...card("ST01-U01"), id: "alternate-print-id" };
    const duplicate = setQuantity(force, alternate.id, 1);
    expect(
      errors(duplicate, [...cards, alternate]).some((issue) =>
        issue.message.includes("Mass Produced"),
      ),
    ).toBe(true);
    expect(additionIssue(force, alternate, [...cards, alternate])).toContain(
      "Mass Produced",
    );
  });
  it("allows repeated Mass Produced units up to scenario size and reminds about physical identification", () => {
    const force = {
      ...setQuantity(createBuild("squad"), card("EX01-U02").id, 3),
      scenario: { name: "Three", unitCount: 3, phases: 2 },
    };
    expect(errors(force)).toEqual([]);
    expect(
      validateBuild(force, cards).some((issue) =>
        issue.message.includes("Timeline token"),
      ),
    ).toBe(true);
    expect(additionIssue(force, card("EX01-U02"), cards)).toContain(
      "unit count",
    );
  });
  it("matches exact signature titles, not the Gundam name or Earth Federation trait", () => {
    const elite = squad(["PA01-U01"]);
    expect(tacticsEligibility(card("ST01-T01"), elite, cards).allowed).toBe(
      false,
    );
    expect(tacticsEligibility(card("PA01-T01"), elite, cards).allowed).toBe(
      true,
    );
    expect(
      tacticsEligibility(card("ST01-T01"), squad(["ST01-U01"]), cards).allowed,
    ).toBe(true);
  });
  it("unlocks trait cards with one matching unit and keeps generic tactics unrestricted", () => {
    expect(
      tacticsEligibility(card("PA01-T04"), squad(["ST01-U04"]), cards).allowed,
    ).toBe(false);
    expect(tacticsEligibility(card("PA01-T04"), squad(), cards).allowed).toBe(
      true,
    );
    expect(
      tacticsEligibility(card("ST01-T09"), squad(["ST01-U04"]), cards).allowed,
    ).toBe(true);
    const special: Card = {
      ...card("PA01-T04"),
      traits: ["Mass Produced"],
      faction: "Incorrect display classification",
    };
    expect(
      tacticsEligibility(special, squad(["EX01-U02"]), cards).allowed,
    ).toBe(true);
  });
  it("does not require Signature cards or infer deck restrictions from effect targets", () => {
    const force = squad();
    const generic = [
      "ST01-T04",
      "ST01-T05",
      "ST01-T06",
      "ST01-T07",
      "ST01-T08",
      "ST01-T09",
      "ST01-T13",
      "ST01-T14",
      "ST01-T15",
    ];
    expect(errors(deck(force, generic), cards, [force])).toEqual([]);
  });
  it("rejects 8/10-card decks and duplicate tactics even when the total is nine", () => {
    const force = squad();
    const tactics = deck(force);
    expect(
      errors(setQuantity(tactics, card("ST01-T01").id, 0), cards, [force]).some(
        (issue) => issue.message.includes("exactly 9"),
      ),
    ).toBe(true);
    expect(
      errors(setQuantity(tactics, card("ST01-T01").id, 2), cards, [force]).some(
        (issue) => issue.message.includes("one copy"),
      ),
    ).toBe(true);
    expect(additionIssue(tactics, card("ST01-T01"), cards, [force])).toContain(
      "one copy",
    );
    expect(additionIssue(tactics, card("ST01-T13"), cards, [force])).toBeUndefined();
    const duplicate = setQuantity(
      setQuantity(tactics, card("ST01-T02").id, 0),
      card("ST01-T01").id,
      2,
    );
    expect(totalCards(duplicate)).toBe(9);
    expect(
      errors(duplicate, cards, [force]).some((issue) =>
        issue.message.includes("one copy"),
      ),
    ).toBe(true);
  });
  it("allows an oversized draft, preserves it in the archive, and validates it after trimming", () => {
    const force = squad();
    let tactics = deck(force);
    for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"]) {
      expect(additionIssue(tactics, card(code), cards, [force])).toBeUndefined();
      tactics = setQuantity(tactics, card(code).id, 1);
    }
    expect(totalCards(tactics)).toBe(12);
    expect(errors(tactics, cards, [force]).map(issue => issue.message)).toContain(
      "Deck requires exactly 9 tactics cards for 2 phases; selected 12.",
    );
    expect(parseArchive(JSON.stringify(makeArchive([force, tactics]))).builds).toEqual([force, tactics]);
    expect(additionIssue(tactics, card("ST01-T13"), cards, [force])).toContain("one copy");
    for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"])
      tactics = setQuantity(tactics, card(code).id, 0);
    expect(errors(tactics, cards, [force])).toEqual([]);
  });
  it("requires 12/15 cards for 3/4 phases and rechecks linked decks when phases change", () => {
    expect(requiredDeckSize(squad([], 3))).toBe(12);
    expect(requiredDeckSize(squad([], 4))).toBe(15);
    const force = squad();
    const tactics = deck(force);
    expect(
      errors(tactics, cards, [
        { ...force, scenario: { ...force.scenario!, phases: 3 } },
      ]).some((issue) => issue.message.includes("exactly 12")),
    ).toBe(true);
  });
  it("rechecks incompatible selections without mutating them when units are removed", () => {
    const force = squad();
    const tactics = deck(force);
    const before = structuredClone(tactics);
    const changed = setQuantity(force, card("ST01-U01").id, 0);
    expect(
      errors(tactics, cards, [changed]).some((issue) =>
        issue.message.includes("Legendary Hero"),
      ),
    ).toBe(true);
    expect(tactics).toEqual(before);
  });
  it("blocks additions without a squad, reports deleted squads and unknown cards, and flags invalid linked squads", () => {
    const force = squad();
    const tactics = deck(force);
    expect(
      additionIssue(
        { ...tactics, squadId: undefined },
        card("ST01-T13"),
        cards,
        [],
      ),
    ).toContain("Link a squad");
    expect(
      errors(tactics).some((issue) => issue.message.includes("missing")),
    ).toBe(true);
    expect(
      errors(setQuantity(force, "unknown", 1)).some((issue) =>
        issue.message.includes("Reference preserved"),
      ),
    ).toBe(true);
    expect(
      errors(tactics, cards, [setQuantity(force, card("ST01-U01").id, 2)]).some(
        (issue) =>
          issue.message.includes("linked squad has composition errors"),
      ),
    ).toBe(true);
  });
});

describe("linked archive compatibility", () => {
  it("loads old v1 builds and round-trips scenario settings and links", () => {
    const legacy = createBuild("deck");
    expect(parseArchive(JSON.stringify(makeArchive([legacy]))).builds).toEqual([
      legacy,
    ]);
    const force = squad();
    const tactics = deck(force);
    expect(
      parseArchive(JSON.stringify(makeArchive([force, tactics]))).builds,
    ).toEqual([force, tactics]);
    expect(() =>
      buildSchema.parse({ ...tactics, scenario: force.scenario }),
    ).toThrow();
    expect(() =>
      buildSchema.parse({
        ...force,
        scenario: { ...force.scenario, phases: 1 },
      }),
    ).toThrow();
  });
  it("exports linked groups and reconnects copied/imported decks to the new squad", () => {
    const force = squad();
    const first = deck(force);
    const second = { ...deck(force), id: "second" };
    expect(linkedBuilds(force, [force, first, second])).toEqual([
      force,
      first,
      second,
    ]);
    expect(linkedBuilds(first, [force, first, second])).toEqual([first, force]);
    const copied = mergeArchive(
      [force, first],
      makeArchive(linkedBuilds(force, [force, first, second])),
    );
    expect(copied[0].id).not.toBe(force.id);
    expect(copied[1].squadId).toBe(copied[0].id);
    expect(copied[2].squadId).toBe(copied[0].id);
    expect(copied.slice(3)).toEqual([force, first]);
  });
  it("does not attach an orphaned imported deck to an unrelated existing matching ID", () => {
    const force = squad();
    const tactics = deck(force);
    expect(
      mergeArchive([force], makeArchive([tactics]))[0].squadId,
    ).toBeUndefined();
  });
});

describe("builder presentation", () => {
  it("explains how to refine oversized drafts using the scenario target", () => {
    for (const phases of [2, 3]) {
      const force = squad(undefined, phases);
      let tactics = deck(force);
      for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"])
        tactics = setQuantity(tactics, card(code).id, 1);
      const html = renderToStaticMarkup(
        <Builder kind="deck" build={tactics} cards={cards} builds={[force, tactics]}
          onOpen={() => {}} onChange={() => {}} onCreate={() => {}}
          onGuide={() => {}} onDetails={() => {}} onSave={() => true} />,
      );
      expect(html).toContain(phases === 2 ? "Remove 3 cards to reach 9." : "Target size reached.");
      expect(html).toContain("You can save your draft at any size.");
      expect(html).toContain("Save deck");
    }
  });
  it("shows eligible tactics, squad linking, targets, and linked export", () => {
    const force = squad(["PA01-U01"]);
    const tactics = { ...createBuild("deck"), squadId: force.id };
    const html = renderToStaticMarkup(
      <Builder
        kind="deck"
        build={tactics}
        builds={[force, tactics]}
        cards={cards}
        onOpen={() => {}}
        onChange={() => {}}
        onCreate={() => {}}
        onGuide={() => {}}
        onDetails={() => {}}
      />,
    );
    expect(html).toContain('id="linked-squad"');
    expect(html).toContain("Protective Shot");
    expect(html).not.toContain("Epic Shot");
    expect(html).toContain("Show unavailable tactics");
    expect(html).toContain("Export linked builds");
    expect(html).toContain("0 / 9");
  });
  it("disables invalid additions in both catalog cards and detail dialogs", () => {
    const common = {
      cards: [card("ST01-T01")],
      kind: "tactics" as const,
      onDetails: () => {},
      onGuide: () => {},
      onAdd: () => {},
    };
    const html = renderToStaticMarkup(
      <CatalogBrowser
        {...common}
        getAddIssue={() => "Requires Legendary Hero"}
      />,
    );
    expect(html).toMatch(/disabled="" title="Requires Legendary Hero"/);
    expect(html).toContain("Requires Legendary Hero");
    expect(
      renderToStaticMarkup(
        <CardDetails
          card={card("ST01-T01")}
          onClose={() => {}}
          onAdd={() => {}}
          addIssue="Requires Legendary Hero"
        />,
      ),
    ).toMatch(/disabled="" title="Requires Legendary Hero"/);
  });
});
