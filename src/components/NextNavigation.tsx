import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { Blocks, Folder, House, Layers, CircuitBoard, BookOpen, ChevronRight } from "lucide-react";
import type { MouseEvent } from "react";
import { viewLabels, type View } from "../domain/navigation";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import ThemeSwitcher from "./ThemeSwitcher";

export const analysisViews = ["attackLab", "synergy", "architect", "weakness"] as const;
const destinations: { view: View; label: string; icon: typeof House; sections: View[] }[] = [
  { view: "overview", label: "Home", icon: House, sections: ["overview"] },
  { view: "units", label: "Catalog", icon: Layers, sections: ["units", "tactics"] },
  { view: "squad", label: "Builder", icon: Blocks, sections: ["squad", "deck"] },
  { view: "library", label: "Archive", icon: Folder, sections: ["library", "summary"] },
  { view: "attackLab", label: "Intelligence Engine", icon: CircuitBoard, sections: [...analysisViews] },
];

type NavigationProps = { view: View; navigate: (view: View) => void };

export function followWorkspaceLink(event: MouseEvent<HTMLAnchorElement>, action: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  action();
}

export function NextNavigation({ view, navigate }: NavigationProps) {
  useLocale();
  const { href } = useWorkspacePresentation();
  return <nav className="next-nav" aria-label={t("nextnavigation.main.navigation")}>
    {destinations.map(({ view: target, label, icon: Icon, sections }) => {
      const current = sections.includes(view);
      const destination = current && view !== "summary" ? view : target;
      return <a key={target} className={target === "attackLab" ? "next-intelligence-link" : undefined} href={href(destination)} aria-current={current ? (view === "summary" ? "true" : "page") : undefined}
        onClick={event => followWorkspaceLink(event, () => navigate(destination))}>
        <Icon size={21} aria-hidden="true" /><span>{localize(label)}</span>
      </a>;
    })}
  </nav>;
}

export function NextDesktopTools({ view, navigate }: NavigationProps) {
  useLocale();
  const { href } = useWorkspacePresentation();
  return <aside className="cyber-desktop-tools">
    <div className="cyber-rail-heading"><CircuitBoard size={19} aria-hidden="true" /><span>{t("cyber.intelligence")}</span></div>
    <nav aria-label={t("analysisheading.analysis.tools")}>
      {[...analysisViews, "guide" as const].map(target => <a key={target} href={href(target)} aria-current={view === target ? "page" : undefined}
        onClick={event => followWorkspaceLink(event, () => navigate(target))}>
        {target === "guide" ? <BookOpen size={16} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}{localize(viewLabels[target])}
      </a>)}
    </nav>
    <p>{t("dashboard.your.builds.stay.in.this.browser.export.a.backup")}</p>
  </aside>;
}

export function NextMore({ view, navigate, adminEnabled }: NavigationProps & {
  adminEnabled: boolean;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  const link = (target: View) => (
    <a key={target} href={href(target)} aria-current={view === target ? "page" : undefined}
      onClick={event => followWorkspaceLink(event, () => navigate(target))}>{localize(viewLabels[target])}</a>
  );
  return <div className="next-more">
    <ThemeSwitcher />
    <section aria-labelledby="next-analysis-label">
      <h3 id="next-analysis-label">{t("analysisheading.analysis.tools")}</h3>
      {analysisViews.map(link)}
    </section>
    {localize(link("guide"))}
    {localize(adminEnabled && link("admin"))}
  </div>;
}

export function NextSectionNavigation({ view, navigate, sections, label }: NavigationProps & {
  sections: readonly View[];
  label: string;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  return <nav className="next-section-nav" aria-label={localize(label)}>
    {sections.map(target => <a key={target} href={href(target)}
      aria-current={view === target ? "page" : undefined}
      onClick={event => followWorkspaceLink(event, () => navigate(target))}>{localize(viewLabels[target])}</a>)}
  </nav>;
}
