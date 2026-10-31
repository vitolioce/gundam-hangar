export const viewLabels = {
  overview: "Overview",
  units: "Unit Cards",
  tactics: "Tactics Cards",
  squad: "Squad & Tactics Builder",
  deck: "Squad & Tactics Builder",
  library: "My archive",
  match: "Battle Companion",
  guide: "Guide & sources",
  admin: "Administration",
} as const;
export type View = keyof typeof viewLabels;

export function resolveView(hash: string, adminEnabled: boolean): View {
  const value = hash.replace(/^#/, "");
  if (value === "admin" && !adminEnabled) return "overview";
  return Object.hasOwn(viewLabels, value) ? value as View : "overview";
}
