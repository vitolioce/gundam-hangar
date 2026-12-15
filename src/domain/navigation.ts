export const viewLabels = {
  overview: "Overview",
  units: "Unit Cards",
  tactics: "Tactics Cards",
  squad: "Squad & Tactics Builder",
  deck: "Squad & Tactics Builder",
  library: "My archive",
  summary: "Squad & deck summary",
  attackLab: "Attack Lab",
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
  attackLab: "/attack-lab",
  guide: "/guide",
  admin: "/admin",
} as const satisfies Record<View, string>;

export const retiredBattlePath = "/battle-companion";
export const retiredAnalysisPaths = ["/synergy-analyzer", "/tactics-architect", "/squad-weakness-detector"] as const;
const retiredAnalysisBookmarks = new Set(["synergy", "architect", "weakness"]);

export function viewFromPath(path: string, adminEnabled: boolean): View | undefined {
  const normalized = path.replace(/\/$/, "") || "/";
  if (retiredAnalysisPaths.some(path => path === normalized)) return "attackLab";
  return (Object.keys(viewPaths) as View[]).find(view =>
    viewPaths[view] === normalized && (view !== "admin" || adminEnabled),
  );
}

// Retired prefixes remain readable for historical bookmarks; only /old serves the legacy UI.
export type WorkspacePrefix = "" | "/old" | "/next" | "/old-style";

export function workspaceHref(prefix: WorkspacePrefix, view: View) {
  return view === "overview" && prefix ? prefix : prefix + viewPaths[view];
}

export function workspaceLocation(path: string, hash: string, adminEnabled: boolean, prefix: WorkspacePrefix = "") {
  // Older bookmarks keep working when opened from the root page.
  const section = (prefix ? path.slice(prefix.length) : path) || "/";
  const view = viewFromPath(section, adminEnabled) ?? "overview";
  const bookmark = section === "/" && hash.startsWith("#") ? resolveView(hash, adminEnabled) : "overview";
  const target = bookmark === "overview" ? view : bookmark;
  const buildId = target === "summary" ? summaryBuildId(hash) : undefined;
  return { view: target, buildId, href: workspaceHref(prefix, target) + (buildId ? summaryHash(buildId) : "") };
}

export function resolveView(hash: string, adminEnabled: boolean): View {
  const value = hash.replace(/^#/, "");
  if (value === "match") return "overview";
  if (retiredAnalysisBookmarks.has(value)) return "attackLab";
  if (value.startsWith("summary/")) return "summary";
  if (value === "admin" && !adminEnabled) return "overview";
  return Object.hasOwn(viewLabels, value) ? value as View : "overview";
}

export function summaryHash(buildId: string): string {
  return `#summary/${encodeURIComponent(buildId)}`;
}

export function builderSelectionHash(buildId: string, squadId?: string): string {
  const selection = new URLSearchParams({ build: buildId });
  if (squadId) selection.set("squad", squadId);
  return `#${selection}`;
}

export function builderSelectionFromHash(hash: string) {
  if (!hash.startsWith("#build=")) return undefined;
  const selection = new URLSearchParams(hash.slice(1));
  const buildId = selection.get("build");
  return buildId ? { buildId, squadId: selection.get("squad") || undefined } : undefined;
}

export function summaryBuildId(hash: string): string | undefined {
  if (!hash.startsWith("#summary/")) return undefined;
  try {
    return decodeURIComponent(hash.slice("#summary/".length)) || undefined;
  } catch {
    return undefined;
  }
}
