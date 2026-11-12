import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import BuildSummary, { summaryComposition } from "../src/components/BuildSummary";
import Library from "../src/components/Library";
import { CardDetails } from "../src/components/Catalog";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { resolveView, summaryBuildId, summaryHash } from "../src/domain/navigation";
import type { Build } from "../src/domain/schemas";

const card = (code: string) => cards.find(item => item.code === code)!;
const squad = { ...setQuantity(createBuild("squad"), card("ST01-U01").id, 1), name: "Alpha squad" };
const deck = { ...setQuantity(createBuild("deck"), card("ST01-T01").id, 1), squadId: squad.id, name: "Alpha tactics", updatedAt: "2026-11-02T10:00:00.000Z" };
const otherDeck = { ...setQuantity(createBuild("deck"), card("ST01-T02").id, 1), squadId: squad.id, name: "Alternative tactics", updatedAt: "2026-11-01T10:00:00.000Z" };
const unrelatedSquad = { ...setQuantity(createBuild("squad"), card("ST01-U02").id, 1), name: "Other squad" };
const callbacks = { onEdit: () => {}, onOpen: () => {}, onBack: () => {}, onDetails: () => {} };
const builds = [squad, otherDeck, deck, unrelatedSquad];
const render = (build?: Build, all = builds) => renderToStaticMarkup(<BuildSummary {...callbacks} build={build} builds={all} cards={cards} />);

describe("saved composition summary", () => {
  it("shows only the selected squad and its latest deck, with read-only card controls", () => {
    const html = render(squad);
    expect(html).toContain(card("ST01-U01").images![0].src);
    expect(html).toContain(card("ST01-T01").images![0].src);
    expect(html).not.toContain(card("ST01-U02").images![0].src);
    expect(html).not.toContain(card("ST01-T02").images![0].src);
    expect(html).not.toContain("Other squad");
    expect(html).toContain("Edit squad");
    expect(html).toContain("Export Squad");
    expect(html).toContain("Copy as Text");
    expect(html).toContain("Export as Image");
    expect(html).toContain("Print Squad");
    expect(html).toContain("Edit deck");
    expect(html).toContain('aria-label="View tactics deck"');
    expect(html).not.toMatch(/Add to builder|Filter by|Remove card|Search cards/);
    expect(summaryComposition(squad, builds).deck?.id).toBe(deck.id);
    expect(builds.map(item => item.id)).toEqual([squad.id, otherDeck.id, deck.id, unrelatedSquad.id]);
  });

  it("opens the exact requested deck instead of substituting the latest one", () => {
    const html = render(otherDeck);
    expect(html).toContain(card("ST01-T02").images![0].src);
    expect(html).not.toContain(card("ST01-T01").images![0].src);
    expect(html).toContain(card("ST01-U01").images![0].src);
    expect(summaryComposition(otherDeck, builds).deck).toBe(otherDeck);
  });

  it("preserves quantities, missing card references, and notes in incomplete builds", () => {
    const draft = { ...setQuantity(setQuantity(squad, card("ST01-U01").id, 2), "retired-unit", 1), notes: "Keep both miniatures visible." };
    const html = render(draft, [draft]);
    expect(html).toContain('aria-label="2 copies"');
    expect(html).toContain("retired-unit");
    expect(html).toContain("Card unavailable");
    expect(html).toContain("Keep both miniatures visible.");
    expect(html).toContain("No tactics deck is linked");
    expect(html).not.toContain("Edit deck</button>");
  });

  it("keeps orphaned decks inspectable without falling back to another squad", () => {
    const orphan = { ...deck, squadId: "deleted-squad" };
    const html = render(orphan, [unrelatedSquad, orphan]);
    expect(html).toContain("Choose squad");
    expect(html).toContain(card("ST01-T01").images![0].src);
    expect(html).not.toContain(card("ST01-U02").images![0].src);
    expect(html).not.toContain("Other squad");
    expect(summaryComposition(orphan, builds).squad).toBeUndefined();
    expect(html).not.toContain("Export Squad");
  });

  it("handles empty builds and stale links without creating or switching builds", () => {
    expect(render(createBuild("squad"))).toContain("No units selected yet");
    expect(render({ ...createBuild("deck"), squadId: squad.id })).toContain("No tactics selected yet");
    expect(render()).toContain("Build not found");
  });

  it("keeps the preview and direct editor actions adjacent in the archive", () => {
    const html = renderToStaticMarkup(<Library {...callbacks} builds={[squad, deck]} cards={cards} onCreate={() => {}} onDelete={() => {}} onDuplicate={() => {}} onImport={() => {}} />);
    const actionLabels: string[][] = [];
    function text(node: any): string { return (node.value ?? "") + (node.childNodes ?? []).map(text).join(""); }
    function visit(node: any) {
      if (node.attrs?.some((attr: any) => attr.name === "class" && attr.value === "archive-build-actions")) {
        actionLabels.push(node.childNodes.filter((child: any) => child.nodeName === "button").map(text));
      }
      (node.childNodes ?? []).forEach(visit);
    }
    visit(parseFragment(html));
    expect(actionLabels.map(labels => labels.slice(0, 2))).toEqual([["Open squad", "Edit squad"], ["Open deck", "Edit deck"]]);
  });

  it("restricts related tactics in summary details to the supplied saved composition", () => {
    const html = renderToStaticMarkup(<CardDetails card={card("ST01-U01")} catalog={[card("ST01-U01"), card("ST01-T04")]} onClose={() => {}} onRelatedDetails={() => {}} />);
    expect(html).not.toContain(card("ST01-T01").images![0].src);
    expect(html).not.toContain("Add to builder");
  });
});

describe("summary navigation", () => {
  it("restores a specific build from an encoded URL after reload or browser back", () => {
    const hash = summaryHash("squad / special #id");
    expect(resolveView(hash, false)).toBe("summary");
    expect(summaryBuildId(hash)).toBe("squad / special #id");
    expect(resolveView("#squad", false)).toBe("squad");
    expect(resolveView("#deck", false)).toBe("deck");
    expect(summaryBuildId("#library")).toBeUndefined();
    expect(summaryBuildId("#summary/%broken")).toBeUndefined();
    expect(summaryBuildId("#summary/")).toBeUndefined();
  });
});
