import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import {
  Blocks,
  BookOpen,
  ChevronRight,
  Database,
  Folder,
  LayoutDashboard,
  Layers,
  Shield,
  SlidersHorizontal,
  Swords,
  Crosshair,
  Network,
  ListChecks,
  Search,
  WifiOff,
  PanelLeftClose,
  X,
} from "lucide-react";
import { Fragment, type MouseEvent } from "react";
import type { View } from "../domain/navigation";
import { useWorkspacePresentation } from "./WorkspacePresentation";
const navigation = [
  { view: "overview", label: "Overview", icon: LayoutDashboard },
  { view: "units", label: "Unit Cards", icon: Shield },
  { view: "tactics", label: "Tactics Cards", icon: Layers },
  { view: "squad", label: "Squad & Tactics Builder", icon: Blocks },
  { view: "match", label: "Battle Companion", icon: Swords },
  { view: "library", label: "My archive", icon: Folder },
  ...(import.meta.env.DEV ? [{ view: "admin", label: "Administration", icon: SlidersHorizontal } as const] : []),
] as const;
const analysis = [
  { view: "attackLab", label: "Attack Lab", icon: Crosshair },
  { view: "synergy", label: "Synergy Analyzer", icon: Network },
  { view: "architect", label: "Tactics Architect", icon: ListChecks },
  { view: "weakness", label: "Squad Weakness Detector", icon: Search },
] as const;
export default function Sidebar({
  view,
  navigate,
  count,
  adminEnabled = import.meta.env.DEV,
  hidden = false,
  onClose,
  onNavigate,
  mobile = false,
  switchLink,
}: {
  view: View;
  navigate: (view: View) => void;
  count: number;
  adminEnabled?: boolean;
  hidden?: boolean;
  onClose?: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
  switchLink?: React.ReactNode;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  const currentView = view === "summary" ? "library" : view === "deck" ? "squad" : view;
  function follow(event: MouseEvent<HTMLAnchorElement>, target: View) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(target);
    onNavigate?.();
  }
  return (
    <aside id="workspace-navigation" className="sidebar" hidden={hidden}>
      <div className="sidebar-heading">
        <a className="brand" href={href("overview")} aria-label={t("sidebar.hangar.overview")} onClick={event => follow(event, "overview")}>
          <div className="brand-mark">
            {t("sidebar.h")}<span />
          </div>
          <div>
            {t("app.hangar")}<small>{t("sidebar.gundam.assemble.builder")}</small>
          </div>
        </a>
        {onClose && (
          <button type="button" className="navigation-toggle" onClick={onClose}
            aria-label={localize(mobile ? "Close navigation" : "Hide navigation")}>
            {mobile ? <X size={20} /> : <PanelLeftClose size={20} />}
          </button>
        )}
      </div>
      <div className="workspace-tag">
        <span className="live-dot" /> {t("sidebar.local.workspace")} <span>{t("sidebar.v.01")}</span>
      </div>
      <p className="nav-label">{t("sidebar.command.center")}</p>
      <nav aria-label={t("nextnavigation.main.navigation")}>
        {[...navigation, ...analysis].filter(item => adminEnabled || item.view !== "admin").map(({ view: target, label, icon: Icon }) => (
          <Fragment key={target}>
            {target === "attackLab" && <p className="nav-label nav-group-label">{t("analysisheading.analysis.tools")}</p>}
            <a
              href={href(target)}
              onClick={event => follow(event, target)}
              className={`nav-item ${currentView === target ? "active" : ""}`}
              aria-current={currentView === target ? "page" : undefined}
            >
              <Icon size={18} strokeWidth={1.6} />
              <span>{localize(label)}</span>
              {localize(target === "library" && count > 0 ? (
                <span className="nav-count">{localize(count)}</span>
              ) : currentView === target ? (
                <ChevronRight size={14} />
              ) : null)}
            </a>
          </Fragment>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <a href={href("guide")}
          className={`nav-item ${view === "guide" ? "active" : ""}`}
          aria-current={view === "guide" ? "page" : undefined}
          onClick={event => follow(event, "guide")}
        >
          <BookOpen size={18} />
          <span>{t("dashboard.guide.sources")}</span>
          <ChevronRight size={14} />
        </a>
        {localize(switchLink)}
        <div className="local-card">
          <div className="local-icon">
            <Database size={18} />
          </div>
          <strong>{t("sidebar.your.hangar.your.data")}</strong>
          <p>
            {t("sidebar.everything.stays.in.this.browser")}<br />
            {t("sidebar.your.squads.and.decks.stay.yours")}</p>
          <span>
            <WifiOff size={12} /> {t("sidebar.100.local")}</span>
        </div>
        <p className="sidebar-disclaimer">
          {t("sidebar.fan.made.unofficial")}<br />
          {t("sidebar.for.the.miniatures.game.not.the.tcg")}</p>
      </div>
    </aside>
  );
}
