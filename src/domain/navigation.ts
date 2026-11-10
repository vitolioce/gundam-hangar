export const viewLabels = {
  overview: "Overview",
  units: "Unit Cards",
  tactics: "Tactics Cards",
  squad: "Squad & Tactics Builder",
  deck: "Squad & Tactics Builder",
  library: "My archive",
  summary: "Squad & deck summary",
  match: "Battle Companion",
  guide: "Guide & sources",
  admin: "Administration",
} as const;
export type View = keyof typeof viewLabels;

export function resolveView(hash: string, adminEnabled: boolean): View {
  const value = hash.replace(/^#/, "");
  if (value.startsWith("summary/")) return "summary";
  if (value === "admin" && !adminEnabled) return "overview";
  return Object.hasOwn(viewLabels, value) ? value as View : "overview";
}

export function summaryHash(buildId: string): string {
  return `#summary/${encodeURIComponent(buildId)}`;
}

export function summaryBuildId(hash: string): string | undefined {
  if (!hash.startsWith("#summary/")) return undefined;
  try {
    return decodeURIComponent(hash.slice("#summary/".length)) || undefined;
  } catch {
    return undefined;
  }
}
