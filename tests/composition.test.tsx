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
  requiredSquadSize,
  tacticsCountForPhases,
  gamePhases,
  tacticsEligibility,
  builderTacticsGroup,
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
    squadSize: codes.length > 3 ? 5 : 3,
    phases,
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
  it("checks the selected squad size without a VP cap", () => {
    const force = squad();
    expect(errors({ ...force, scenario: undefined })).toEqual([]);
    expect(
      errors({
        ...force,
        squadSize: 5,
        scenario: { name: "Five", phases: 2, unitCount: 5 },
      }).map((issue) => issue.message),
    ).toContain("Squad requires 5 units; selected 3.");
    expect(
      errors(
        squad(["EX01-U02", "ST01-U01", "PA01-U01", "ST01-U02", "ST01-U03"]),
      ),
    ).toEqual([]);
  });
  it("allows different Gundam card numbers but rejects repeated non-Mass Produced numbers across IDs", () => {
    const force = squad(["ST01-U01", "PA01-U01"]);
    expect(errors(force).map(issue => issue.message)).toEqual(["Squad requires 3 units; selected 2."]);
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
      "3-unit limit",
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
      "Deck requires exactly 9 tactics cards for 2 game phases; selected 12.",
    );
    expect(parseArchive(JSON.stringify(makeArchive([force, tactics]))).builds).toEqual([force, tactics]);
    expect(additionIssue(tactics, card("ST01-T13"), cards, [force])).toContain("one copy");
    for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"])
      tactics = setQuantity(tactics, card(code).id, 0);
    expect(errors(tactics, cards, [force])).toEqual([]);
  });
  it("derives tactics counts from phases independently of squad size", () => {
    for (const size of [3, 5] as const) {
      for (const [phases, expected] of [[2, 9], [3, 12], [4, 15], [5, 18]]) {
        expect(requiredDeckSize({ ...squad(), squadSize: size, phases })).toBe(expected);
        expect(tacticsCountForPhases(phases)).toBe(expected);
      }
    }
    expect(tacticsCountForPhases(1)).toBe(9);
    expect(tacticsCountForPhases(0)).toBe(9);
  });
  it("revalidates the same draft when phases change without changing its entries", () => {
    const force = squad();
    let tactics = deck(force);
    for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"])
      tactics = setQuantity(tactics, card(code).id, 1);
    const before = structuredClone(tactics);
    expect(errors(tactics, cards, [force]).some(issue => issue.message.includes("exactly 9"))).toBe(true);
    expect(errors(tactics, cards, [{ ...force, phases: 3 }])).toEqual([]);
    expect(errors(tactics, cards, [{ ...force, phases: 4 }]).some(issue => issue.message.includes("exactly 15"))).toBe(true);
    expect(tactics).toEqual(before);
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
          issue.message.includes("linked squad requires 3 units"),
      ),
    ).toBe(true);
  });
});

describe("linked archive compatibility", () => {
  it("reads legacy squad sizes and round-trips the new format without losing selections", () => {
    const three = squad();
    const five = squad(["EX01-U02", "ST01-U01", "PA01-U01", "ST01-U02", "ST01-U03"]);
    expect(requiredSquadSize(createBuild("squad"))).toBe(3);
    expect(requiredSquadSize({ ...five, squadSize: undefined })).toBe(5);
    expect(requiredSquadSize({ ...five, squadSize: undefined, scenario: undefined })).toBe(5);
    expect(requiredSquadSize({ ...three, squadSize: undefined, scenario: undefined })).toBe(3);
    expect(requiredSquadSize({ ...five, squadSize: 3 })).toBe(3);
    const smaller = { ...five, squadSize: 3 as const };
    expect(smaller.entries).toEqual(five.entries);
    expect(errors(smaller).map(issue => issue.message)).toContain("Squad requires 3 units; selected 5.");
    const archive = parseArchive(JSON.stringify(makeArchive([three, five])));
    expect(archive.builds).toEqual([three, five]);
    expect(() => buildSchema.parse({ ...five, squadSize: 4 })).toThrow();
    expect(() => buildSchema.parse({ ...createBuild("deck"), squadSize: 3 })).toThrow();
    const configured = { ...five, phases: 5 };
    expect(parseArchive(JSON.stringify(makeArchive([configured]))).builds).toEqual([configured]);
    expect(gamePhases({ ...five, phases: undefined, scenario: { name: "Legacy", phases: 4 } })).toBe(4);
    expect(gamePhases({ ...five, phases: 3, scenario: { name: "Legacy", phases: 4 } })).toBe(3);
    expect(gamePhases({ ...five, phases: undefined, scenario: undefined })).toBe(2);
    expect(() => buildSchema.parse({ ...five, phases: 1 })).toThrow();
    expect(() => buildSchema.parse({ ...createBuild("deck"), phases: 3 })).toThrow();
  });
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
  it("offers squad formats only in Units and removes scenario configuration messages from Tactics", () => {
    const force = { ...squad(), scenario: undefined };
    const tactics = deck(force);
    const common = { cards, builds: [force, tactics], onOpen: () => {}, onChange: () => {},
      onCreate: () => {}, onGuide: () => {}, onDetails: () => {} };
    const units = renderToStaticMarkup(<Builder {...common} kind="squad" build={force} />);
    expect(units).toContain("Squad size");
    expect(units).toMatch(/type="radio" name="squad-size" checked="" value="3"/);
    expect(units).toContain('value="5"');
    const html = renderToStaticMarkup(<Builder {...common} kind="deck" build={tactics} />);
    expect(html).not.toMatch(/scenario/i);
    expect(html).not.toContain('name="squad-size"');
    expect(html).toContain("Core composition checks passed.");
  });
  it("shows phase-based draft targets for both squad formats", () => {
    for (const squadSize of [3, 5] as const) {
      for (const [phases, target] of [[2, 9], [3, 12], [4, 15], [5, 18]]) {
      const force = { ...squad(undefined, phases), squadSize };
      let tactics = deck(force);
      for (const code of ["ST01-T13", "ST01-T14", "ST01-T15"])
        tactics = setQuantity(tactics, card(code).id, 1);
      const html = renderToStaticMarkup(
        <Builder kind="deck" build={tactics} cards={cards} builds={[force, tactics]}
          onOpen={() => {}} onChange={() => {}} onCreate={() => {}}
          onGuide={() => {}} onDetails={() => {}} onSave={() => true} />,
      );
      expect(html).toContain(`12 / ${target}`);
      expect(html).toContain('id="game-phases"');
      expect(html).toContain(`${target} tactics cards`);
      expect(html).toContain(phases === 2 ? "Remove 3 cards" : phases === 3 ? "Target size reached" : `Add ${target - 12} cards`);
      expect(html).not.toMatch(/scenario/i);
      expect(html).toContain("You can save your draft at any size.");
      expect(html).toContain("Save deck");
      }
    }
  });
  it("groups tactics by the selected squad and keeps unavailable choices separate", () => {
    const force = squad(["EX01-U03"]);
    for (const [code, group] of [["EX01-T03", "signature"], ["EX01-T04", "faction"], ["EX01-T09", "generic"], ["EX01-T01", "unavailable"], ["EX02-T04", "unavailable"]] as const)
      expect(builderTacticsGroup(card(code), force, cards)).toBe(group);
    const other = squad(["EX02-U01"]);
    expect(builderTacticsGroup(card("EX01-T03"), other, cards)).toBe("unavailable");
    expect(builderTacticsGroup(card("EX02-T04"), other, cards)).toBe("faction");
  });
  it("shows eligible tactics, squad linking, targets, and linked export", () => {
    const force = squad(["PA01-U01"]);
    const tactics = { ...createBuild("deck"), squadId: force.id };
    const render = (showUnavailable?: boolean) => renderToStaticMarkup(
      <Builder
        kind="deck"
        showUnavailable={showUnavailable}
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
    const html = render();
    expect(html).toContain('data-tactics-group="signature" open=""');
    expect(html).toContain('data-tactics-group="faction"><summary>');
    expect(html).toContain('data-tactics-group="generic"><summary>');
    expect(html).not.toContain('data-tactics-group="unavailable"');
    expect(render(true)).toContain('data-tactics-group="unavailable"><summary>');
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
