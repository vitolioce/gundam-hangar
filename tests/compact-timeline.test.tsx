import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { closeMatch, createMatch, type Match } from "../src/domain/match";
import CompactTimeline, { compactTimelinePositions } from "../src/components/CompactTimeline";

function fixture(opponent = false): Match {
  const force = ["ST01-U01", "ST01-U02", "EX01-U03"].reduce((build, code) =>
    setQuantity(build, cards.find(card => card.code === code)!.id, 1), createBuild("squad"));
  return createMatch(force, cards, { opponent: opponent ? force : undefined, firstPlayer:"me", phases:3 });
}

describe("compact mobile Timeline", () => {
  it("shows only the first three occupied positions from the current absolute tick, including future phases", () => {
    const match = fixture(true);
    match.phase = 2;
    match.round = 9;
    [18, 19, 20, 21, 22, 31].forEach((tick, index) => { match.units[index].nextTick = tick; });
    const before = structuredClone(match);
    const positions = compactTimelinePositions(match);
    expect(positions.map(position => [position.tick, position.phase, position.round])).toEqual([[19,2,9],[20,2,10],[21,3,1]]);
    expect(positions[0].current).toBe(true);
    expect(match).toEqual(before);
  });
  it("retains each player's stack order without inventing a combined activation order", () => {
    const match = fixture(true);
    match.units.forEach((unit, index) => { unit.nextTick = 1; unit.order = 10 - index; });
    const html = renderToStaticMarkup(<CompactTimeline match={match} onShowFull={() => {}} />);
    expect(html).toContain("Your stack");
    expect(html).toContain("Opponent stack");
    expect(html.indexOf(match.units[2].name)).toBeLessThan(html.indexOf(match.units[0].name));
    expect(html).toContain("Stack order is shown separately for each player");
    expect(html).toContain("You to activate");
  });
  it("identifies untracked opponents and keeps a full Timeline escape hatch", () => {
    const match = fixture();
    const html = renderToStaticMarkup(<CompactTimeline match={match} onShowFull={() => {}} onDetails={() => {}} />);
    expect(html).toContain("YOUR TIMELINE ONLY");
    expect(html).toContain("Opponent positions are not tracked");
    expect(html).toContain("Show full Timeline");
    expect(html).toContain("View card:");
    expect(html).not.toContain("Deploy &amp; activate");
  });
  it("presents finished matches as read-only snapshots and labels positions after game end", () => {
    const match = closeMatch(fixture());
    match.units.forEach(unit => { unit.nextTick = 31; });
    const html = renderToStaticMarkup(<CompactTimeline match={match} onShowFull={() => {}} />);
    expect(html).toContain("Timeline snapshot");
    expect(html).toContain("Closed match · read-only");
    expect(html).toContain("After final phase");
    expect(html).not.toContain("to activate");
  });
});
