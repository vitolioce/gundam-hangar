import { gamePhases, requiredDeckSize, requiredSquadSize, signatureTitle } from "./rules";
import type { Build, Card, CardImage } from "./schemas";

export interface SquadExportRow {
  name: string;
  quantity: number;
  details: string;
  image?: CardImage;
}

export interface SquadExportData {
  name: string;
  deckName?: string;
  composition: string;
  units: SquadExportRow[];
  tactics: SquadExportRow[];
}

const inline = (value: string) => value.replace(/\s+/gu, " ").trim();

function exportRows(build: Build, cards: Map<string, Card>): SquadExportRow[] {
  return build.entries.map(({ cardId, quantity }) => {
    const card = cards.get(cardId);
    if (!card || (build.kind === "squad" ? card.kind !== "unit" : card.kind !== "tactics")) {
      return { name: "Card unavailable", quantity, details: inline(cardId) };
    }
    const level = card.kind === "unit" ? card.stats.Level ?? card.metadata?.Level : null;
    const signature = card.kind === "tactics" ? signatureTitle(card) : null;
    return {
      name: inline(card.name),
      quantity,
      details: [
        card.code,
        level != null && inline(String(level)) ? `Level ${inline(String(level))}` : null,
        card.kind === "tactics" ? card.metadata?.Type : null,
        signature ? `Signature: ${signature}` : null,
      ].filter(Boolean).map(item => inline(String(item))).join(" · "),
      image: card.kind === "unit" ? card.images?.[0] : undefined,
    };
  });
}

export function squadExportData(squad: Build, deck: Build | undefined, catalog: Card[]): SquadExportData {
  const cards = new Map(catalog.map(card => [card.id, card]));
  const units = exportRows(squad, cards);
  const tactics = deck ? exportRows(deck, cards) : [];
  const count = (rows: SquadExportRow[]) => rows.reduce((total, row) => total + row.quantity, 0);
  return {
    name: inline(squad.name),
    deckName: deck && inline(deck.name),
    composition: [
      `${count(units)} / ${requiredSquadSize(squad)} units`,
      deck ? `${count(tactics)} / ${requiredDeckSize(squad)} Tactics cards` : "No linked Tactics deck",
      `${gamePhases(squad)} phases`,
    ].join(" · "),
    units,
    tactics,
  };
}

export function squadExportText(data: SquadExportData) {
  const list = (rows: SquadExportRow[], empty: string) => rows.length
    ? rows.map(row => `- ${row.quantity}x ${row.name}${row.details ? ` — ${row.details}` : ""}`)
    : [empty];
  return [
    "GUNDAM HANGAR — SQUAD EXPORT", "", `Squad: ${data.name}`, data.composition,
    "", "UNITS", ...list(data.units, "No units selected."),
    "", data.deckName ? `TACTICS CARDS — ${data.deckName}` : "TACTICS CARDS",
    ...list(data.tactics, data.deckName ? "No Tactics selected." : "No linked Tactics deck."),
    "", "Generated with Gundam Hangar",
  ].join("\n");
}

export function squadExportFilename(name: string, downloadedAt = new Date()) {
  const slug = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").slice(0, 72).replace(/^-+|-+$/g, "");
  const year = String(downloadedAt.getFullYear()).padStart(4, "0");
  const month = String(downloadedAt.getMonth() + 1).padStart(2, "0");
  const day = String(downloadedAt.getDate()).padStart(2, "0");
  return `${slug || "squad"}-${year}${month}${day}.png`;
}
