import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import Dashboard from "../src/components/Dashboard";
import Library from "../src/components/Library";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import type { Build } from "../src/domain/schemas";

const card = (code: string) => cards.find(item => item.code === code)!;
function squad(name: string): Build {
  return {
    ...["ST01-U01", "ST01-U02", "ST01-U04"].reduce((build, code) => setQuantity(build, card(code).id, 1), createBuild("squad")),
    name, phases: 3,
  };
}
const callbacks = { onOpen: () => {}, onEdit: () => {}, onCreate: () => {}, onDelete: () => {}, onDuplicate: () => {}, onImport: () => {} };

describe("returning-player home and grouped archive", () => {
  it("puts the most recently edited build first and shows its real phase target", () => {
    const force = { ...squad("My squad"), updatedAt: "2026-11-01T10:00:00.000Z" };
    const deck = { ...setQuantity(createBuild("deck"), card("ST01-T01").id, 1), name: "Latest deck", squadId: force.id, updatedAt: "2026-11-05T10:00:00.000Z" };
    const html = renderToStaticMarkup(<Dashboard cards={cards} builds={[force, deck]} navigate={() => {}} create={() => {}} open={() => {}} onImport={() => {}} />);
    expect(html).toContain("CONTINUE BUILDING");
    expect(html).toContain("Resume deck");
    expect(html.indexOf("Latest deck")).toBeLessThan(html.indexOf("RECENT BUILDS"));
    expect(html).toContain("1/12");
    expect(html).toContain("3 phases");
    expect(html).toContain(card("ST01-U01").images![0].src);
  });
  it("keeps decks under their squad and preserves orphaned decks with a relink action", () => {
    const first = squad("First squad");
    const second = squad("Second squad");
    const deck = { ...createBuild("deck"), name: "Linked plan", squadId: first.id };
    const orphan = { ...createBuild("deck"), name: "Preserved plan", squadId: "deleted-squad" };
    const html = renderToStaticMarkup(<Library {...callbacks} cards={cards} builds={[first, second, deck, orphan]} />);
    const tree = parseFragment(html);
    const groups: string[] = [];
    function content(node: any): string {
      return (node.value ?? "") + (node.childNodes ?? []).map(content).join(" ");
    }
    function visit(node: any) {
      if (node.attrs?.some((attr: any) => attr.name === "class" && attr.value === "archive-squad-group")) groups.push(content(node));
      for (const child of node.childNodes ?? []) visit(child);
    }
    visit(tree);
    expect(groups).toHaveLength(2);
    expect(groups.find(group => group.includes("First squad"))).toContain("Linked plan");
    expect(groups.find(group => group.includes("Second squad"))).not.toContain("Linked plan");
    expect(groups.every(group => !group.includes("Preserved plan"))).toBe(true);
    expect(html).toContain("Decks needing a squad");
    expect(html).toContain("Choose squad");
    expect(html).toContain('aria-label="Delete Preserved plan"');
  });
});
