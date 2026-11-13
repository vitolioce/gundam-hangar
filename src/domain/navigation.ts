export const viewLabels = {
  overview: "Overview",
  units: "Unit Cards",
  tactics: "Tactics Cards",
  squad: "Squad & Tactics Builder",
  deck: "Squad & Tactics Builder",
  library: "My archive",
  summary: "Squad & deck summary",
  match: "Battle Companion",
  attackLab: "Attack Lab",
  synergy: "Synergy Analyzer",
  architect: "Tactics Architect",
  weakness: "Squad Weakness Detector",
  guide: "Guide & sources",
  admin: "Administration",
} as const;
export type View = keyof typeof viewLabels;

export const viewPaths = {
  overview: "/",
  units: "/unit-cards",
  tactics: "/tactics-cards",
  squad: "/squad-builder",
  deck: "/deck-builder",
  library: "/my-archive",
  summary: "/build-summary",
  match: "/battle-companion",
  attackLab: "/attack-lab",
  synergy: "/synergy-analyzer",
  architect: "/tactics-architect",
  weakness: "/squad-weakness-detector",
  guide: "/guide",
  admin: "/admin",
} as const satisfies Record<View, string>;

export function viewFromPath(path: string, adminEnabled: boolean): View | undefined {
  const normalized = path.replace(/\/$/, "") || "/";
  return (Object.keys(viewPaths) as View[]).find(view =>
    viewPaths[view] === normalized && (view !== "admin" || adminEnabled),
  );
}

export function workspaceLocation(path: string, hash: string, adminEnabled: boolean) {
  // Older bookmarks keep working when opened from the root page.
  const view = viewFromPath(path, adminEnabled) ?? "overview";
  const target = path === "/" && hash.startsWith("#") ? resolveView(hash, adminEnabled) : view;
  const buildId = target === "summary" ? summaryBuildId(hash) : undefined;
  return { view: target, buildId, href: viewPaths[target] + (buildId ? summaryHash(buildId) : "") };
}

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
