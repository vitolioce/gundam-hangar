import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { buildStatus } from "../src/domain/build-status";
import { buildProgress } from "../src/components/BuildPreview";
import Builder from "../src/components/Builder";
import { CatalogBrowser, CardDetails } from "../src/components/Catalog";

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
  it("exposes selected quantities and valid card controls in compact mode", () => {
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
});
