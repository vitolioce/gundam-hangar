export const viewLabels = {
  overview: "Panoramica",
  units: "Unit Cards",
  tactics: "Tactics Cards",
  squad: "Squad Builder",
  deck: "Tactics Deck Builder",
  library: "Il mio archivio",
  guide: "Guida & fonti",
  admin: "Amministrazione",
} as const;
export type View = keyof typeof viewLabels;

export function resolveView(hash: string, adminEnabled: boolean): View {
  const value = hash.replace(/^#/, "");
  if (value === "admin" && !adminEnabled) return "overview";
  return Object.hasOwn(viewLabels, value) ? value as View : "overview";
}
