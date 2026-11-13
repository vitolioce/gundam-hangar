import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../data-sources/bandai-images-2026-10-29.json";
import scans from "../data-sources/dx01-images.json";
import printed from "../src/data/intelligence/printed.json";
import { cards } from "../src/domain/catalog";
import { validatePrintedData } from "../src/domain/intelligence/printed";

const darilbalde = cards.find(card => card.code === "EX02-U03")!;
const warEdge = cards.find(card => card.code === "ST01-T11")!;
const images = [...manifest.images, ...scans.images.map(item => ({ ...item, pageUrl: item.src, sourceUrl: item.src }))];
const imageHashes = new Map(printed.cards.map(({ code }) => {
  const image = images.find(item => item.code === code)!;
  const bytes = readFileSync(new URL(`../public${image.src}`, import.meta.url));
  return [image.src, createHash("sha256").update(bytes).digest("hex")];
}));

describe("printed data validation", () => {
  it("validates printed review for every official card against the catalog and original image bytes", async () => {
    const data = await validatePrintedData(printed, cards, images, imageHashes);
    expect(new Set(data.cards.map(card => card.code))).toEqual(new Set(
      cards.filter(card => card.source.kind === "official").map(card => card.code),
    ));
    expect(data.cards.find(card => card.code === "PA01-U02")?.absentSections)
      .toEqual([{ kind: "ability", name: "Challenge" }]);
  });

  it("allows partially reviewed catalogs but requires each reviewed card section to be accounted for", async () => {
    const [first] = printed.cards;
    const partial = { ...printed, cards: [first] };
    await expect(validatePrintedData(partial, cards, images, imageHashes)).resolves.toEqual(partial);
    const incomplete = { ...printed, cards: [{ ...first, sections: first.sections.slice(1) }] };
    await expect(validatePrintedData(incomplete, cards, images, imageHashes))
      .rejects.toThrow(/incomplete printed section review/);
  });

  it("rejects absent section records that do not identify a catalog section", async () => {
    const record = printed.cards.find(card => card.code === "PA01-U02")!;
    const data = { ...printed, cards: [{ ...record, absentSections: [{ kind: "ability", name: "Unknown" }] }] };
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/missing or ambiguous absent section reference/);
  });

  it("rejects unknown card codes", async () => {
    const data = structuredClone(printed);
    data.cards[0].code = "EX02-U99";
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/EX02-U99: unknown catalog code/);
  });

  it("rejects unknown section references", async () => {
    const data = structuredClone(printed);
    data.cards[0].sections[0].name = "Unknown weapon";
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/unknown section attack:Unknown weapon/);
  });

  it("rejects ambiguous catalog codes", async () => {
    const duplicate = { ...darilbalde, id: "another-darilbalde" };
    await expect(validatePrintedData(printed, [...cards, duplicate], images, imageHashes))
      .rejects.toThrow(/ambiguous catalog code/);
  });

  it("rejects ambiguous unit sections", async () => {
    const catalog = cards.map(card => card === darilbalde
      ? { ...card, sections: [...card.sections!, card.sections![0]] }
      : card);
    await expect(validatePrintedData(printed, catalog, images, imageHashes))
      .rejects.toThrow(/ambiguous section attack:Shackle Claw/);
  });

  it("rejects ambiguous Attack Tactics headings", async () => {
    const catalog = cards.map(card => card === warEdge
      ? { ...card, text: `${card.text}\nBeam Sword` }
      : card);
    await expect(validatePrintedData(printed, catalog, images, imageHashes))
      .rejects.toThrow(/ambiguous section attack:Beam Sword/);
  });

  it("rejects duplicate card annotations", async () => {
    const data = structuredClone(printed);
    data.cards.push(data.cards[0]);
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/duplicate printed annotation/);
  });

  it("rejects duplicate section annotations", async () => {
    const [first, ...rest] = printed.cards;
    const data = {
      ...printed,
      cards: [{ ...first, sections: [...first.sections, first.sections[0]] }, ...rest],
    };
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/duplicate section annotation/);
  });

  it.each([
    { timelineCost: -1 },
    { strength: 1.5 },
    { range: { kind: "numeric", value: "2" } },
    { range: { kind: "SP" } },
  ])("rejects invalid printed values %j", async values => {
    const data = structuredClone(printed);
    Object.assign(data.cards[0].sections[0], values);
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toMatchObject({ name: "ZodError" });
  });

  it("rejects a revised catalog entry even when its code and section headings match", async () => {
    const catalog = cards.map(card => card === warEdge
      ? { ...card, text: card.text!.replace("Damage +1", "Damage +2") }
      : card);
    await expect(validatePrintedData(printed, catalog, images, imageHashes))
      .rejects.toThrow(/ST01-T11: catalog revision mismatch/);
  });

  it("rejects annotations pinned to a different image", async () => {
    const data = structuredClone(printed);
    data.cards[0].imageSha256 = data.cards[1].imageSha256;
    await expect(validatePrintedData(data, cards, images, imageHashes))
      .rejects.toThrow(/EX02-U03: image SHA-256 mismatch/);
  });

  it("rejects changed local image bytes", async () => {
    const hashes = new Map(imageHashes);
    hashes.set("/images/bandai/ex02-u03.webp", "0".repeat(64));
    await expect(validatePrintedData(printed, cards, images, hashes))
      .rejects.toThrow(/EX02-U03: image SHA-256 mismatch/);
  });

  it("rejects a locally edited card even when its code and image match", async () => {
    const catalog = cards.map(card => card === darilbalde ? { ...card, locallyEdited: true } : card);
    await expect(validatePrintedData(printed, catalog, images, imageHashes))
      .rejects.toThrow(/expected an unmodified official card/);
  });
});
