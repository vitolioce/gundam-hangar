import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import ActiveUnitControls from "../src/components/ActiveUnitControls";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { applyMatchAction, createMatch, type Match } from "../src/domain/match";

const unit = cards.find(card => card.code === "ST01-U01")!;
function fixture() {
  if (unit.kind !== "unit") throw Error();
  const force = setQuantity(createBuild("squad"), unit.id, 1);
  const initial = createMatch(force, [{ ...unit, stats: { ...unit.stats, Timeline: 1 } }]);
  return applyMatchAction(initial, { type: "start", unitId: initial.units[0].id });
}
const props = { onAction: () => {}, onDefeat: () => {} };
function buttons(html: string) {
  const result: Record<string, string>[] = [];
  function visit(node: any) {
    if (node.tagName === "button") result.push(Object.fromEntries(node.attrs.map((attr: any) => [attr.name, attr.value])));
    for (const child of node.childNodes ?? []) visit(child);
  }
  visit(parseFragment(html));
  return result;
}
describe("active unit resources", () => {
  it("renders nothing without an active unit and preserves input snapshots", () => {
    const match = fixture();
    const before = structuredClone(match);
    expect(renderToStaticMarkup(<ActiveUnitControls {...props} match={{ ...match, active: null }} />)).toBe("");
    renderToStaticMarkup(<ActiveUnitControls {...props} match={match} />);
    expect(match).toEqual(before);
  });
  it("honours maximum HP and active Shield bounds with full accessible unit names", () => {
    const match = fixture();
    const html = renderToStaticMarkup(<ActiveUnitControls {...props} match={match} />);
    const controls = buttons(html);
    expect(controls.find(item => item["aria-label"] === `Increase HP — ${unit.name}`)).toHaveProperty("disabled");
    expect(controls.find(item => item["aria-label"] === `Increase Active Shields — ${unit.name}`)).toHaveProperty("disabled");
    expect(html).toContain(`Disarm — ${unit.name}`);
    expect(html).not.toContain("Deploy &amp; activate");
    expect(html).not.toContain("Timeline correction");
  });
  it("prompts for defeat without scoring or mutating a zero-HP unit", () => {
    const match = fixture();
    const damaged = { ...match, units: match.units.map(item => ({ ...item, hp: 0 })) };
    const html = renderToStaticMarkup(<ActiveUnitControls {...props} match={damaged} />);
    expect(html).toContain("Confirm defeat");
    expect(damaged.scores).toEqual(match.scores);
    expect(damaged.units[0].hp).toBe(0);
  });
  it("disables all resource and status commands for finished, closed and Reserve units", () => {
    const match = fixture();
    const variants: Match[] = [
      { ...match, finished: true },
      { ...match, finished: true, closedAt: new Date().toISOString() },
      { ...match, units: match.units.map(item => ({ ...item, deployed: false })) },
    ];
    for (const variant of variants) {
      const controls = buttons(renderToStaticMarkup(<ActiveUnitControls {...props} match={variant} />));
      expect(controls.length).toBeGreaterThan(0);
      expect(controls.every(item => "disabled" in item)).toBe(true);
    }
  });
});
