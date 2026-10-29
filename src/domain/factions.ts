import { z } from "zod";
import defaults from "../data/faction-colors.json";

export const factionKey = (name: string) => name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Usa un colore nel formato #RRGGBB.").transform(value => value.toUpperCase());
export const factionColorsSchema = z.unknown().refine(value =>
  !value || typeof value !== "object" || !Object.keys(value).some(key => ["__proto__", "constructor", "prototype"].includes(key)),
  "Nome fazione non valido.",
).pipe(z.record(
  z.string().min(1).max(160).refine(key => factionKey(key) === key && !/[,;\n]/.test(key) && !["__proto__", "constructor", "prototype"].includes(key), "Nome fazione non valido."),
  colorSchema,
)).refine(value => Object.keys(value).length <= 1000, "Troppe associazioni colore.");
export type FactionColors = z.infer<typeof factionColorsSchema>;
export const defaultFactionColors: FactionColors = factionColorsSchema.parse(defaults);

export function splitFactions(value: string | null | undefined): string[] {
  const names = new Map<string, string>();
  for (const part of (value ?? "").split(/[,;\n]+/)) {
    const name = part.trim().replace(/\s+/g, " ");
    if (name && !names.has(factionKey(name))) names.set(factionKey(name), name);
  }
  return [...names.values()];
}

export function listFactions(cards: { faction: string | null }[], custom: FactionColors = {}): string[] {
  const names = new Map<string, string>();
  for (const name of cards.flatMap(card => splitFactions(card.faction))) {
    if (!names.has(factionKey(name))) names.set(factionKey(name), name);
  }
  // Keep previously configured factions manageable, even if a card was removed.
  for (const key of Object.keys(custom)) if (!names.has(key)) names.set(key, key);
  return [...names.values()].sort((a,b) => a.localeCompare(b,"it"));
}

export function factionColor(name: string, custom: FactionColors = {}): string {
  const key = factionKey(name);
  if (Object.hasOwn(custom,key)) return custom[key];
  if (Object.hasOwn(defaultFactionColors,key)) return defaultFactionColors[key];
  // Stable presentation color for new names; never changes card data or faction identity.
  let hash = 2166136261;
  for (const character of key) hash = Math.imul(hash ^ character.codePointAt(0)!, 16777619);
  const hue = (hash >>> 0) % 360 / 60;
  const chroma = .52;
  const x = chroma * (1 - Math.abs(hue % 2 - 1));
  const rgb = hue < 1 ? [chroma,x,0] : hue < 2 ? [x,chroma,0] : hue < 3 ? [0,chroma,x] : hue < 4 ? [0,x,chroma] : hue < 5 ? [x,0,chroma] : [chroma,0,x];
  return "#" + rgb.map(channel => Math.round((channel + .36) * 255).toString(16).padStart(2,"0")).join("").toUpperCase();
}

function luminance(color: string): number {
  const linear = [1,3,5].map(offset => {
    const channel = parseInt(color.slice(offset,offset + 2),16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}

export function badgeContrast(background: string, foreground: string): number {
  const values = [luminance(background),luminance(foreground)].sort((a,b) => b-a);
  return (values[0] + .05) / (values[1] + .05);
}

export function readableBadgeText(color: string): "#000000" | "#FFFFFF" {
  return badgeContrast(color,"#000000") >= badgeContrast(color,"#FFFFFF") ? "#000000" : "#FFFFFF";
}
