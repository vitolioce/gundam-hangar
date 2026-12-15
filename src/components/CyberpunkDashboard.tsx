import { ArrowUpRight, Blocks, Folder, Layers, BookOpen, Upload, Crosshair } from "lucide-react";
import { t, type TranslationKey } from "../i18n";
import { useLocale } from "../i18n/react";
import type { View } from "../domain/navigation";
import { followWorkspaceLink } from "./NextNavigation";
import { useWorkspacePresentation } from "./WorkspacePresentation";

/** Presentation only: all destinations use the existing workspace router. */
export default function CyberpunkDashboard({ navigate, onImport }: {
  navigate: (view: View) => void; onImport: () => void;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  const features: { view: View; title: TranslationKey; description: TranslationKey; Icon: typeof Blocks; accent: string }[] = [
    { view: "squad", title: "cyber.builder", description: "cyber.builder.description", Icon: Blocks, accent: "cyan" },
    { view: "units", title: "cyber.catalog", description: "cyber.catalog.description", Icon: Layers, accent: "magenta" },
    { view: "library", title: "buildsummary.my.archive", description: "cyber.archive.description", Icon: Folder, accent: "amber" },
  ];
  return <>
    <section className="cyber-hero" aria-labelledby="cyber-title">
      <img className="next-home-brand-art" src="/images/cyber-hangar.webp" alt="" width={1672} height={941} fetchPriority="high" />
      <div className="cyber-hero-copy">
        <p className="cyber-kicker"><span aria-hidden="true">// </span>{t("cyber.command")}</p>
        <p className="cyber-welcome">{t("cyber.welcome")}</p>
        <h1 id="cyber-title">GUNDAM<br /><span>HANGAR</span></h1>
        <p className="cyber-tagline">{t("cyber.tagline")}</p>
        <a className="cyber-hero-action" href={href("squad")} onClick={event => followWorkspaceLink(event, () => navigate("squad"))}>
          {t("cyber.builder")}<ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
      <div className="cyber-hero-rail" aria-hidden="true"><span>GH / MS-01</span><span>001 ━━━━━ 003</span></div>
    </section>
    <section className="cyber-features" aria-label={t("dashboard.explore.and.manage")}>
      {features.map(({ view, title, description, Icon, accent }, index) => <a key={view} className={`cyber-feature cyber-${accent}`}
        href={href(view)} onClick={event => followWorkspaceLink(event, () => navigate(view))}>
        <div className="cyber-feature-art" aria-hidden="true"><Icon strokeWidth={1} /><span>0{index + 1} / GH</span></div>
        <div className="cyber-feature-copy"><h2>{t(title)}<ArrowUpRight size={22} aria-hidden="true" /></h2><p>{t(description)}</p></div>
      </a>)}
    </section>
    <section className="cyber-quick" aria-labelledby="cyber-quick-title">
      <div className="cyber-panel-heading"><h2 id="cyber-quick-title">{t("cyber.quick")}</h2><span aria-hidden="true">// GH</span></div>
      <div className="cyber-quick-grid">
        {([
          { view: "units", key: "admin.unit.cards", Icon: Layers },
          { view: "tactics", key: "admin.tactics.cards", Icon: Crosshair },
          { view: "attackLab", key: "dashboard.attack.lab", Icon: Crosshair },
          { view: "guide", key: "dashboard.guide.sources", Icon: BookOpen },
        ] as const).map(({ view, key, Icon }) => <a key={view} href={href(view)} onClick={event => followWorkspaceLink(event, () => navigate(view))}>
          <Icon size={24} strokeWidth={1.5} aria-hidden="true" /><span>{t(key)}</span>
        </a>)}
        <button type="button" onClick={onImport}><Upload size={24} strokeWidth={1.5} aria-hidden="true" /><span>{t("dashboard.import.a.build")}</span></button>
      </div>
    </section>
  </>;
}
