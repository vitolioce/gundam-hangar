import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { z } from "zod";
import { catalogSchema, cardImageSchema, type Card } from "./schemas";

type Node = DefaultTreeAdapterMap["node"];
const snapshotSchema = z.object({
  checkedAt: z.iso.date(), sourceCategory: z.url(),
  pages: z.array(z.object({ url: z.url(), text: z.string(), html: z.string() })),
});
function descendants(node: Node): Node[] {
  return "childNodes" in node ? node.childNodes.flatMap(child => [child, ...descendants(child)]) : [];
}
function attr(node: Node, name: string) {
  return "attrs" in node ? node.attrs.find(value => value.name === name)?.value ?? "" : "";
}
function hasClass(node: Node, name: string) { return attr(node, "class").split(/\s+/).includes(name); }
function find(node: Node, name: string) { return descendants(node).find(child => hasClass(child, name)); }
function text(node: Node | undefined): string {
  if (!node) return "";
  if ("value" in node) return node.value.replace(/\s+/g, " ").trim();
  return "childNodes" in node ? node.childNodes.map(text).join(" ").replace(/\s+/g, " ").trim() : "";
}
function value(node: Node, name: string) { return text(find(node, name)); }
function clean(value: string): string | null { return value && value !== "-" ? value : null; }
function blockText(node: Node) {
  return ("childNodes" in node ? node.childNodes : [])
    .filter(child => !("tagName" in child && child.tagName === "h3"))
    .map(child => {
      const icons = descendants(child).filter(item => "tagName" in item && item.tagName === "img")
        .map(item => attr(item, "alt")).filter(Boolean);
      return [text(child), ...icons.map(icon => `[${icon}]`)].filter(Boolean).join(" ");
    }).filter(Boolean).join("\n");
}

// Editorial classification of the official Trait tags; no pilot/series is inferred.
const factionTags = new Set(["Earth Federation", "Londo Bell", "Zeon", "Asticassia", "Tekkadan", "Gjallarhorn", "OZ", "White Fang", "G Team", "Civilian"]);
export type BandaiIdentity = { code: string; legacyId: string | null };

export function importBandaiSnapshot(input: unknown, kind: Card["kind"], identities: BandaiIdentity[]) {
  const snapshot = snapshotSchema.parse(input);
  const expectedPath = `/en-us/site/gundam-assemble/${kind === "unit" ? "unitlist" : "tacticscard"}/`;
  const category = new URL(snapshot.sourceCategory);
  if (category.origin !== "https://global.bandai-hobby.net" || category.pathname !== expectedPath)
    throw new Error("Categoria Bandai inattesa.");
  const seen = new Set<string>();
  const cards: Card[] = snapshot.pages.map(page => {
    const url = new URL(page.url);
    if (url.origin !== category.origin || url.pathname !== `${expectedPath}modal.php` || url.searchParams.get("modal") !== "true")
      throw new Error("URL dettaglio Bandai inatteso.");
    const root = parseFragment(page.html);
    const code = value(root, "p-cardmodal__id");
    const identity = identities.find(item => item.code === code);
    if (!identity || seen.has(code) || url.searchParams.get("cardid") !== code.toLowerCase())
      throw new Error(`Codice Bandai mancante, duplicato o discordante: ${code}`);
    seen.add(code);
    const nameNode = find(root, "p-cardmodal__name");
    const model = value(root, "p-cardmodal__num");
    const officialName = text(nameNode).replace(model ? new RegExp(`\\s*${model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) : /$^/, "").trim();
    const signature = clean(value(root, "p-cardmodal__signatureTag").replace(/^Signature Tag\s*/, ""));
    const traits = descendants(find(root, "p-cardmodal__factionTag") ?? root)
      .filter(node => hasClass(node, "p-cardmodal__tagName")).map(text).filter(Boolean);
    const set = value(root, "p-cardmodal_info-wheretogetitList");
    if (!officialName || !set) throw new Error(`Dettaglio Bandai incompleto: ${code}`);
    const weapons = descendants(root).filter(node => hasClass(node, "p-cardmodal__weaponWrap"));
    const abilities = descendants(root).filter(node => hasClass(node, "p-cardmodal__abilityWrap"));
    const image = descendants(find(root, "p-cardmodal__imgWrap") ?? root).find(node => "tagName" in node && node.tagName === "img");
    const common = {
      id: identity.legacyId ?? `bandai-${kind}-${code.toLowerCase()}`,
      name: kind === "unit" && signature ? `${officialName} (${signature})` : officialName,
      code, series: null,
      faction: traits.filter(trait => factionTags.has(trait)).join(", ") || null,
      set, traits: signature ? [signature, ...traits] : traits,
      text: kind === "tactics" ? weapons.map(blockText).join("\n\n") || null : null,
      source: { title: `Bandai — ${code} ${officialName}`, url: page.url, checkedAt: snapshot.checkedAt,
        kind: "official" as const, verifiedAgainstOfficial: true,
        attribution: "BANDAI SPIRITS; ©SUNRISE / ©SUNRISE・MBS. Trascrizione dei dettagli web ufficiali." },
      isDemo: false,
      metadata: { "Official Name": officialName, ...(model ? { Model: model } : {}),
        ...(signature ? { "Signature Tag": signature } : {}), "Block Icon": value(root, "p-cardmodal__blockicon"),
        ...(kind === "tactics" ? { Type: value(root, "p-cardmodal__effectType").replace(/^Effect Type\s*/, "") } : {}),
        "Card Image Reference": image ? attr(image, "src") : null },
      dataWarnings: [kind === "unit"
        ? "Trascritti i dettagli web ufficiali. Costo TL, Range e Strength delle armi non sono esposti nel testo web e non sono stati trascritti dall’immagine della carta."
        : "Trascritti i dettagli web ufficiali. Costi TL/energia ed eventuali valori dell’attacco presenti soltanto nell’immagine della carta non sono stati trascritti."],
      sections: kind === "unit" ? [
        ...weapons.map(node => ({ category: "attack" as const, name: value(node, "p-cardmodal__info-weaponName"), text: blockText(node) })),
        ...abilities.map(node => ({ category: "ability" as const, name: value(node, "p-cardmodal__info-description-name"), text: blockText(node) })),
      ] : [],
    };
    return kind === "unit" ? { ...common, kind, stats: {
      HP: clean(value(root, "p-cardmodal_statusHp").replace(/^HP\s*/, "")),
      VP: clean(value(root, "p-cardmodal_statusVp").replace(/^VP\s*/, "")),
      Timeline: clean(value(root, "p-cardmodal_statusTl").replace(/^TL\s*/, "")),
    } } : { ...common, kind, timing: null };
  });
  if (seen.size !== identities.length) throw new Error("Scansione Bandai incompleta.");
  return catalogSchema.parse({ schemaVersion: 1, game: "gundam-assemble", cards });
}

export const bandaiImageManifestSchema = z.object({
  checkedAt: z.iso.date(),
  images: z.array(z.object({
    code:z.string(), src:z.string(), sourceUrl:z.url(), pageUrl:z.url(),
    width:z.number().int().positive(), height:z.number().int().positive(), sha256:z.string().regex(/^[a-f0-9]{64}$/),
  }).strict()),
}).strict();

export function attachBandaiImages(cards: Card[], input: unknown): Card[] {
  const manifest = bandaiImageManifestSchema.parse(input);
  const records = new Map(manifest.images.map(image => [image.code, image]));
  if (records.size !== manifest.images.length || records.size !== cards.length)
    throw new Error("Manifest immagini Bandai incompleto o duplicato.");
  return cards.map(card => {
    const image = records.get(card.code ?? "");
    if (!image || image.sourceUrl !== card.metadata?.["Card Image Reference"] || image.pageUrl !== card.source.url ||
      image.src !== `/images/bandai/${card.code?.toLowerCase()}.webp`)
      throw new Error(`Immagine Bandai discordante: ${card.code}`);
    return { ...card, images: [cardImageSchema.parse({
      id:`bandai-image-${card.code?.toLowerCase()}`, src:image.src,
      alt:`${card.code} — ${card.name}`, width:image.width, height:image.height,
      sourceUrl:image.sourceUrl, category:"official-bandai", rotation:0,
      caption:`Immagine ufficiale Bandai — ${card.code}. © BANDAI SPIRITS / SUNRISE / MBS.`,
    })] };
  });
}
