import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CardImageDetails } from "../src/components/CardArtwork";
import { displayCardImage } from "../src/domain/card-artwork";
import { cards } from "../src/domain/catalog";

const find = (code: string) => cards.find(card => card.code === code)!;

describe("display card artwork", () => {
  it("covers every base DX01 and PA01 card and only uses reverse art for units", () => {
    const targets = cards.filter(card => /^(DX01|PA01)-[UT]\d{2}$/.test(card.code ?? ""));
    const used = new Set<string>();
    expect(targets).toHaveLength(60);
    for (const card of targets) {
      const prefix = "/images/bandai/hd/" + card.code!.toLowerCase();
      for (const side of ["front", "back"] as const) {
        const image = displayCardImage(card, side);
        if (side === "back" && card.kind === "tactics") {
          expect(image).toBeUndefined();
          continue;
        }
        expect(image?.src).toBe(prefix + (side === "back" ? "-back" : "") + ".webp");
        expect(image?.rotation).toBe(0);
        const bytes = readFileSync(new URL("../public" + image!.src, import.meta.url));
        expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
        used.add(image!.src.split("/").at(-1)!);
      }
    }
    expect(used.size).toBe(75);
    expect(new Set(readdirSync(new URL("../public/images/bandai/hd/", import.meta.url)))).toEqual(used);
  });

  it("preserves variants and other sets and only shows the back control where available", () => {
    for (const code of ["DX01-U05A", "DX01-U09A", "DX01-U11A", "ST01-U01", "EX01-T03"]) {
      const original = find(code);
      expect(displayCardImage(original)).toBe(original.images?.[0]);
      expect(displayCardImage(original, "back")).toBeUndefined();
      expect(renderToStaticMarkup(<CardImageDetails card={original} />)).not.toContain("Show card back");
    }
    const card = find("DX01-U02");
    const html = renderToStaticMarkup(<CardImageDetails card={card} />);
    expect(html).toContain('src="/images/bandai/hd/dx01-u02.webp"');
    expect(html).toContain("Show card back");
    expect(html).not.toContain("dx01-u02-back.webp");
    expect(card.images?.[0].src).toBe("/images/bandai/dx01-u02.webp");
  });
});
