import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { buildStatus } from "../src/domain/build-status";
import { buildProgress } from "../src/components/BuildPreview";
import Builder from "../src/components/Builder";
import { CatalogBrowser, CardDetails } from "../src/components/Catalog";
import { WorkspacePresentation } from "../src/components/WorkspacePresentation";

const viewport = vi.hoisted(() => ({ compact: false }));
vi.mock("../src/hooks/useMediaQuery", () => ({ useMediaQuery: () => viewport.compact }));
const unit = cards.find(card => card.code === "ST01-U01")!;
const tactic = cards.find(card => card.code === "ST01-T01")!;
const callbacks = { onOpen: () => {}, onChange: () => {}, onCreate: () => {}, onGuide: () => {}, onDetails: () => {} };

function inspectControls(html: string) {
  const ids: string[] = [];
  function visit(node: any, inButton = false) {
    const id = node.attrs?.find((attr: any) => attr.name === "id")?.value;
    if (id) ids.push(id);
    if (node.tagName === "button") expect(inButton).toBe(false);
    for (const child of node.childNodes ?? []) visit(child, inButton || node.tagName === "button");
  }
  visit(parseFragment(html));
  expect(new Set(ids).size).toBe(ids.length);
  return ids;
}

describe("integrated workspace presentation", () => {
  it("uses identical states in archive previews and builder validation", () => {
    const force = setQuantity(createBuild("squad"), unit.id, 1);
    const deck = { ...setQuantity(createBuild("deck"), tactic.id, 1), squadId: force.id };
    for (const build of [force, deck, setQuantity(force, "missing-card", 1)]) {
      const state = buildStatus(build, cards, [force, deck]);
      expect(buildProgress(build, cards, [force, deck]).tone).toBe(state.state);
    }
  });
  it("mounts a single editable selection with unique form IDs on desktop and mobile", () => {
    const force = setQuantity(createBuild("squad"), unit.id, 1);
    const before = structuredClone(force);
    for (const compact of [false, true]) {
      viewport.compact = compact;
      const html = renderToStaticMarkup(<Builder {...callbacks} kind="squad" build={force} cards={cards} builds={[force]} />);
      const ids = inspectControls(html);
      expect(ids.filter(id => id === "build-name")).toHaveLength(1);
      expect(ids.filter(id => id === "build-notes")).toHaveLength(1);
      expect(ids.includes("builder-selection-dialog")).toBe(compact);
    }
    expect(force).toEqual(before);
  });
  it("defaults to Cards in the modern unit catalog, tactics catalog and builder", () => {
    const force = setQuantity(createBuild("squad"), unit.id, 1);
    for (const compact of [false, true]) {
      viewport.compact = compact;
      for (const view of [
        <CatalogBrowser {...callbacks} cards={cards} kind="unit" />,
        <CatalogBrowser {...callbacks} cards={cards} kind="tactics" />,
        <Builder {...callbacks} kind="squad" build={force} cards={cards} builds={[force]} />,
      ]) {
        const html = renderToStaticMarkup(
          <WorkspacePresentation.Provider value={{ modern: true, prefix: "" }}>{view}</WorkspacePresentation.Provider>,
        );
        expect(html).toMatch(/class="catalog-browser [^"]*layout-cards"/);
        expect(html).toContain('aria-label="Cards grid view" aria-pressed="true"');
        expect(html).toContain('aria-label="Compact list view" aria-pressed="false"');
      }
    }
  });
  it("exposes selected quantities and valid card controls on mobile", () => {
    viewport.compact = true;
    const html = renderToStaticMarkup(<CatalogBrowser cards={[unit]} kind="unit" onGuide={() => {}} onDetails={() => {}}
      onAdd={() => {}} getSelectedQuantity={() => 1} getAddIssue={() => "Only one copy allowed"} />);
    inspectControls(html);
    expect(html).toContain("Selected");
    expect(html).toContain("Only one copy allowed");
  });
  it("keeps the original image and reference details accessible in one dialog", () => {
    const html = renderToStaticMarkup(<CardDetails card={tactic} catalog={cards} onClose={() => {}} />);
    inspectControls(html);
    expect(html.match(/<dialog\b/g)).toHaveLength(1);
    expect(html).toContain("Enlarge card image");
    expect(html).toContain("Image credits &amp; downloads");
    expect(html).toContain(tactic.images![0].src);
  });
  it("keeps selected tactics removable even when adding is blocked, and exposes both toggle states", () => {
    for (const [quantity, issue] of [[1, "Only one copy allowed"], [1, "Deck is full"], [0, undefined], [0, "Deck is full"]] as const) {
      const html = renderToStaticMarkup(<CatalogBrowser cards={[tactic]} kind="tactics" onGuide={() => {}} onDetails={() => {}}
        onAdd={() => {}} onRemove={() => {}} getSelectedQuantity={() => quantity} getAddIssue={() => issue} />);
      inspectControls(html);
      const buttons: any[] = [];
      function visit(node: any) {
        if (node.tagName === "button" && node.attrs?.some((attr: any) => attr.name === "aria-pressed" && attr.value === String(quantity > 0)) &&
          node.attrs?.some((attr: any) => attr.name === "aria-label" && attr.value === tactic.name)) buttons.push(node);
        for (const child of node.childNodes ?? []) visit(child);
      }
      visit(parseFragment(html));
      expect(buttons).toHaveLength(1);
      expect(buttons[0].attrs.some((attr: any) => attr.name === "disabled")).toBe(quantity === 0 && Boolean(issue));
      if (quantity > 0) expect(buttons[0].attrs).toContainEqual({ name: "title", value: `Remove ${tactic.name}` });
    }
  });
});
