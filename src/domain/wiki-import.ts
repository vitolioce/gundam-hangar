import { z } from "zod";
import { catalogSchema, GAME, type Card } from "./schemas";

const fieldSchema = z.object({
  key: z.string(),
  value: z.string(),
  section: z.string().nullable(),
});
const imageSchema = z.object({ alt: z.string(), url: z.url() });
const cellSchema = z.object({ text: z.string(), icons: z.array(imageSchema) });
const blockSchema = z.object({
  tag: z.string(),
  text: z.string(),
  links: z.array(z.object({ text: z.string(), url: z.string() })),
  tables: z.array(z.array(z.array(cellSchema))),
});
export const wikiSnapshotSchema = z
  .object({
    sourceCategory: z.url(),
    checkedAt: z.iso.date(),
    expectedPages: z.number().int().positive(),
    license: z.object({
      name: z.string(),
      url: z.url(),
      attribution: z.string(),
    }),
    pages: z.array(
      z.object({
        requestedTitle: z.string(),
        title: z.string(),
        url: z.url(),
        finalUrl: z.url(),
        fields: z.array(fieldSchema),
        model: z.string().nullable(),
        infoboxes: z.array(
          z.object({
            title: z.string().optional(),
            model: z.string().nullable(),
            fields: z.array(fieldSchema),
          }),
        ),
        blocks: z.array(blockSchema),
        categories: z.array(z.string()),
        footer: z.string(),
      }),
    ),
    errors: z.array(z.unknown()).optional(),
  })
  .superRefine((snapshot, ctx) => {
    if (
      snapshot.expectedPages !== snapshot.pages.length ||
      snapshot.errors?.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Scansione incompleta: non sostituire il catalogo.",
      });
    if (
      new Set(snapshot.pages.map((page) => page.url)).size !==
      snapshot.pages.length
    )
      ctx.addIssue({
        code: "custom",
        message: "URL duplicati nella scansione.",
      });
  });
type WikiPage = z.infer<typeof wikiSnapshotSchema>["pages"][number];
type Block = WikiPage["blocks"][number];

const present = (value?: string) => value?.trim() || null;
// IDs locali derivati dall'URL, mai dal modello o da un presunto codice ufficiale.
export function wikiCardId(url: string, kind: Card["kind"]): string {
  const page = decodeURIComponent(
    new URL(url).pathname.split("/wiki/")[1] ?? "",
  );
  return `wiki-${kind}-${page
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;
}
function blockText(block: Block): string {
  if (!block.tables.length) return block.text;
  return block.tables
    .map((table) =>
      table
        .map((row) =>
          row
            .map((cell) =>
              [cell.text, ...cell.icons.map((icon) => `[${icon.alt}]`)]
                .filter(Boolean)
                .join(" "),
            )
            .join(" | "),
        )
        .join("\n"),
    )
    .join("\n\n");
}
function scopedBlocks(page: WikiPage): Block[] {
  if (page.infoboxes.length <= 1) return page.blocks;
  // Zeong Head è un rinvio a una sezione della pagina di Zeong: niente fusione delle statistiche.
  const headIndex = page.blocks.findIndex(
    (block) => block.tag === "H2" && block.text === page.infoboxes[1]?.title,
  );
  if (headIndex < 0)
    throw new Error(`Impossibile separare i profili: ${page.requestedTitle}`);
  return page.requestedTitle === page.infoboxes[1]?.title
    ? page.blocks.slice(headIndex + 1)
    : page.blocks.slice(0, headIndex);
}
function extractSections(
  blocks: Block[],
  warnings: string[],
): NonNullable<Card["sections"]> {
  const sections: NonNullable<Card["sections"]> = [];
  let category: "attack" | "ability" | null = null;
  let current: NonNullable<Card["sections"]>[number] | undefined;
  for (const block of blocks) {
    if (block.tag === "H2") {
      category = /^(Attacks|Weapons)$/i.test(block.text)
        ? "attack"
        : /^Abilities$/i.test(block.text)
          ? "ability"
          : null;
      current = undefined;
    } else if (block.tag === "H3" && category) {
      if (/^(xx|tbd|unknown|\?+)$/i.test(block.text)) {
        warnings.push(
          `La wiki contiene una sezione segnaposto «${block.text}»: esclusa dai dettagli; conservata nella raccolta originale.`,
        );
        current = undefined;
      } else {
        current = { category, name: block.text, text: null };
        sections.push(current);
      }
    } else if (current) {
      const text = blockText(block).trim();
      if (text)
        current.text = [current.text, text].filter(Boolean).join("\n\n");
    }
  }
  return sections;
}
function productName(blocks: Block[]): string | null {
  const intro = blocks.slice(
    0,
    blocks.findIndex((block) => block.tag === "H2") < 0
      ? undefined
      : blocks.findIndex((block) => block.tag === "H2"),
  );
  const link = intro
    .flatMap((block) => block.links)
    .find((link) =>
      /Gundam_Assemble_(Starter_Set|Deluxe_Set|Paint_Pack|Expansion_Set)/.test(
        link.url,
      ),
    );
  if (link) return present(link.text);
  return present(
    intro
      .map((block) => block.text)
      .join(" ")
      .match(
        /(?:Gundam Assemble )?(?:Deluxe Set|Paint Pack|Starter Set|Expansion Set)\s*\d+(?:\s*\([A-Z]+-?\d+\))?/i,
      )?.[0],
  );
}

export function importWikiSnapshot(
  input: unknown,
  kind: Card["kind"],
): { schemaVersion: 1; game: typeof GAME; cards: Card[] } {
  const snapshot = wikiSnapshotSchema.parse(input);
  const cards = snapshot.pages.map((page): Card => {
    const warnings: string[] = [];
    const infobox =
      page.infoboxes.find((box) => box.title === page.requestedTitle) ??
      page.infoboxes[0];
    if (!infobox) throw new Error(`Infobox mancante: ${page.requestedTitle}`);
    const fields = infobox.fields;
    const field = (key: string) =>
      present(fields.find((item) => item.key === key)?.value);
    const blocks = scopedBlocks(page);
    const sections = extractSections(blocks, warnings);
    for (const category of ["attack", "ability"] as const) {
      const listed = fields
        .filter(
          (field) =>
            field.section ===
              (category === "attack" ? "Attacks" : "Abilities") && field.value,
        )
        .map((field) => field.value);
      const actual = sections
        .filter((section) => section.category === category)
        .map((section) => section.name);
      const normalize = (value: string) =>
        value.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (
        listed.length &&
        JSON.stringify(listed.map(normalize)) !==
          JSON.stringify(actual.map(normalize))
      )
        warnings.push(
          `Indice wiki (${category === "attack" ? "armi" : "abilità"}): ${listed.join("; ")}. Titoli nel corpo: ${actual.join("; ") || "assenti"}. Discrepanza conservata, non corretta.`,
        );
    }
    if (kind === "unit") {
      for (const stat of ["HP", "VP", "Timeline"])
        if (!field(stat))
          warnings.push(
            `${stat} non disponibile nell'infobox di questa variante.`,
          );
      if (
        sections.some(
          (section) =>
            section.category === "attack" &&
            /(?:Range|Strength):\s*(?:\n|$)/.test(section.text ?? ""),
        )
      )
        warnings.push(
          "Una o più armi hanno Range o Strength lasciati vuoti nella wiki.",
        );
      const productLinks = blocks
        .flatMap((block) => block.links)
        .filter((link) => /Expansion_Set/.test(link.url));
      if (
        productLinks.some(
          (link) =>
            /\(EX02\)/.test(link.text) && /Expansion_Set_01/.test(link.url),
        )
      )
        warnings.push(
          "La wiki indica EX02 nel testo ma collega la pagina Expansion Set 01. Set riportato come nel testo, da verificare.",
        );
    }
    const metadata: Record<string, string | null> = {};
    for (const entry of fields.filter(
      (entry) => entry.section === "Tags" && entry.value,
    ))
      metadata[entry.key] = entry.value;
    if (infobox.model) metadata.Model = infobox.model;
    const related = field("Tactics");
    if (related) metadata["Tactics Card"] = related;
    if (kind === "tactics")
      for (const key of ["TL", "Range", "Strength"])
        if (field(key)) metadata[key] = field(key);
    const firstHeading = blocks.findIndex((block) => block.tag === "H2");
    const introduction = blocks
      .slice(0, firstHeading < 0 ? undefined : firstHeading)
      .filter((block) => block.tag === "P")
      .map((block) => block.text)
      .filter(Boolean)
      .join("\n\n");
    const series = present(introduction.match(/appearing in (.+?)\.$/)?.[1]);
    const sourceUrl = page.finalUrl || page.url;
    const history = new URL(sourceUrl);
    history.hash = "";
    history.search = "?action=history";
    const common = {
      id: wikiCardId(page.url, kind),
      name: page.requestedTitle,
      code: null,
      series,
      faction: field("Faction"),
      set: kind === "unit" ? productName(blocks) : null,
      traits: [],
      text: kind === "tactics" ? field("Eff") : present(introduction),
      isDemo:
        page.categories.includes("Demo") ||
        /\(Demo\)/i.test(page.requestedTitle),
      metadata,
      sections,
      dataWarnings: warnings,
      source: {
        title: `Gundam Assemble Wiki — ${page.requestedTitle}`,
        url: sourceUrl,
        checkedAt: snapshot.checkedAt,
        kind: "community-wiki" as const,
        verifiedAgainstOfficial: false,
        attribution:
          "Gundam Assemble Wiki contributors; trascrizione e organizzazione dei dati a cura di HANGAR.",
        historyUrl: history.href,
        license: { name: snapshot.license.name, url: snapshot.license.url },
      },
    };
    if (kind === "unit")
      return {
        ...common,
        kind,
        stats: {
          HP: field("HP"),
          VP: field("VP"),
          Timeline: field("Timeline"),
        },
      };
    // Command/Response/Attack è il Type della wiki, non un timing inventato.
    return { ...common, kind, timing: null };
  });
  return catalogSchema.parse({ schemaVersion: 1, game: GAME, cards });
}
