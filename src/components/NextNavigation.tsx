import { Blocks, Folder, House, Layers, Swords } from "lucide-react";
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
  { view: "match", label: "Battle", icon: Swords, sections: ["match"] },
];

type NavigationProps = { view: View; navigate: (view: View) => void };

export function followWorkspaceLink(event: MouseEvent<HTMLAnchorElement>, action: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  action();
}

export function NextNavigation({ view, navigate }: NavigationProps) {
  const { href } = useWorkspacePresentation();
  return <nav className="next-nav" aria-label="Main navigation">
    {destinations.map(({ view: target, label, icon: Icon, sections }) => {
      const current = sections.includes(view);
      const destination = current && view !== "summary" ? view : target;
      return <a key={target} href={href(destination)} aria-current={current ? (view === "summary" ? "true" : "page") : undefined}
        onClick={event => followWorkspaceLink(event, () => navigate(destination))}>
        <Icon size={21} aria-hidden="true" /><span>{label}</span>
      </a>;
    })}
  </nav>;
}

export function NextMore({ view, navigate, adminEnabled, switchLink }: NavigationProps & {
  adminEnabled: boolean;
  switchLink: React.ReactNode;
}) {
  const { href } = useWorkspacePresentation();
  const link = (target: View) => (
    <a key={target} href={href(target)} aria-current={view === target ? "page" : undefined}
      onClick={event => followWorkspaceLink(event, () => navigate(target))}>{viewLabels[target]}</a>
  );
  return <div className="next-more">
    {switchLink}
    <ThemeSwitcher />
    <section aria-labelledby="next-analysis-label">
      <h3 id="next-analysis-label">Analysis tools</h3>
      {analysisViews.map(link)}
    </section>
    {link("guide")}
    {adminEnabled && link("admin")}
  </div>;
}

export function NextSectionNavigation({ view, navigate, sections, label }: NavigationProps & {
  sections: readonly View[];
  label: string;
}) {
  const { href } = useWorkspacePresentation();
  return <nav className="next-section-nav" aria-label={label}>
    {sections.map(target => <a key={target} href={href(target)}
      aria-current={view === target ? "page" : undefined}
      onClick={event => followWorkspaceLink(event, () => navigate(target))}>{viewLabels[target]}</a>)}
  </nav>;
}
