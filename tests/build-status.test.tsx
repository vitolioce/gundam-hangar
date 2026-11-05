import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { buildStatus } from "../src/domain/build-status";
import { tacticsEligibility } from "../src/domain/rules";
import type { Build } from "../src/domain/schemas";
import BuildValidation from "../src/components/BuildValidation";

const card = (code: string) => cards.find(item => item.code === code)!;
const squad = () => ["ST01-U01", "ST01-U02", "ST01-U04"].reduce(
  (build, code) => setQuantity(build, card(code).id, 1), createBuild("squad"),
);
const deck = (force: Build, count = 9): Build => ({
  ...createBuild("deck"), squadId: force.id,
  entries: cards.filter(item => item.kind === "tactics" && tacticsEligibility(item, force, cards).allowed)
    .slice(0, count).map(item => ({ cardId: item.id, quantity: 1 })),
});

describe("build presentation states", () => {
  it("treats empty and oversized composition as editable drafts", () => {
    expect(buildStatus(createBuild("squad"), cards).state).toBe("draft");
    const force = squad();
    const pool = deck(force, 12);
    const state = buildStatus(pool, cards, [force]);
    expect(state.state).toBe("draft");
    expect(state.corrections).toEqual([]);
    expect(state.selected).toBe(12);
    expect(state.target).toBe(9);
    expect(pool.entries).toHaveLength(12);
  });
  it("distinguishes an incomplete linked squad from invalid selections", () => {
    const incomplete = setQuantity(createBuild("squad"), card("ST01-U01").id, 1);
    const state = buildStatus(deck(incomplete), cards, [incomplete]);
    expect(state.state).toBe("draft");
    expect(state.needsUnits).toBe(true);
    const invalid = setQuantity(setQuantity(createBuild("squad"), card("ST01-U01").id, 2), card("ST01-U02").id, 1);
    expect(buildStatus(deck(invalid), cards, [invalid]).state).toBe("review");
  });
  it("keeps eligibility and missing-card problems in the correction state", () => {
    const force = squad();
    const incompatible = { ...createBuild("deck"), squadId: force.id, entries: [{ cardId: card("PA01-T01").id, quantity: 1 }] };
    expect(buildStatus(incompatible, cards, [force]).state).toBe("review");
    expect(buildStatus(setQuantity(force, "unknown-card", 1), cards).state).toBe("review");
    expect(buildStatus({ ...deck(force), squadId: "missing" }, cards).missingSquad).toBe(true);
  });
  it("keeps source notes secondary when composition checks pass", () => {
    const force = squad();
    const state = buildStatus(deck(force), cards, [force]);
    expect(state.state).toBe("ready");
    expect(state.notes.length).toBeGreaterThan(0);
    const html = renderToStaticMarkup(<BuildValidation status={state} onEditUnits={() => {}} onGuide={() => {}} />);
    expect(html).toContain("Core composition checks passed.");
    expect(html).toContain("Data &amp; table notes");
    expect(html).toContain('<details class="build-data-notes">');
    expect(html).not.toMatch(/scenario/i);
  });
  it("offers a direct repair action for incomplete or missing squad links", () => {
    const force = setQuantity(createBuild("squad"), card("ST01-U01").id, 1);
    const render = (status: ReturnType<typeof buildStatus>) => renderToStaticMarkup(
      <BuildValidation status={status} onEditUnits={() => {}} onGuide={() => {}} />,
    );
    expect(render(buildStatus(deck(force), cards, [force]))).toContain("Edit units");
    expect(render(buildStatus({ ...deck(force), squadId: "missing" }, cards))).toContain("Choose squad");
  });
});
