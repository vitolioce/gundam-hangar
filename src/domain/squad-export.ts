import { t, label } from "../i18n";
import { gamePhases, requiredDeckSize, requiredSquadSize, signatureTitle } from "./rules";
import type { Build, Card, CardImage } from "./schemas";
import { displayCardImage } from "./card-artwork";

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
      return { name: label("Card unavailable"), quantity, details: inline(cardId) };
    }
    const level = card.kind === "unit" ? card.stats.Level ?? card.metadata?.Level : null;
    const signature = card.kind === "tactics" ? signatureTitle(card) : null;
    return {
      name: inline(card.name),
      quantity,
      details: [
        card.code,
        level != null && inline(String(level)) ? `${label("Level")} ${inline(String(level))}` : null,
        card.kind === "tactics" ? card.metadata?.Type : null,
        signature ? `Signature: ${signature}` : null,
      ].filter(Boolean).map(item => inline(String(item))).join(" · "),
      image: card.kind === "unit" ? displayCardImage(card) : undefined,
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
      t("squad-export.p0.p1.units", { p0: count(units), p1: requiredSquadSize(squad) }),
      deck ? t("squad-export.p0.p1.tactics.cards", { p0: count(tactics), p1: requiredDeckSize(squad) }) : label("No linked Tactics deck"),
      t("squad-export.p0.phases", { p0: gamePhases(squad) }),
    ].join(" · "),
    units,
    tactics,
  };
}

export function squadExportText(data: SquadExportData) {
  const list = (rows: SquadExportRow[], empty: string) => rows.length
    ? rows.map(row => `- ${row.quantity}x ${row.name}${row.details ? ` — ${row.details}` : ""}`)
    : [label(empty)];
  return [
    "GUNDAM HANGAR — SQUAD EXPORT", "", t("exports.squadName", { name: data.name }), data.composition,
    "", label("UNITS"), ...list(data.units, "No units selected."),
    "", data.deckName ? t("squad-export.tactics.cards.p0", { p0: data.deckName }) : label("TACTICS CARDS"),
    ...list(data.tactics, data.deckName ? "No Tactics selected." : "No linked Tactics deck."),
    "", label("Generated with Gundam Hangar"),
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
