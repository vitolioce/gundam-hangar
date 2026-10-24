import {
  Blocks,
  BookOpen,
  ChevronRight,
  Command,
  Database,
  Folder,
  LayoutDashboard,
  Layers,
  Shield,
  WifiOff,
} from "lucide-react";
import type { View } from "./App";
const navigation = [
  { view: "overview", label: "Panoramica", icon: LayoutDashboard },
  { view: "units", label: "Unit Cards", icon: Shield },
  { view: "tactics", label: "Tactics Cards", icon: Layers },
  { view: "squad", label: "Squad Builder", icon: Blocks },
  { view: "deck", label: "Tactics Deck Builder", icon: Command },
  { view: "library", label: "Il mio archivio", icon: Folder },
] as const;
export default function Sidebar({
  view,
  navigate,
  count,
}: {
  view: View;
  navigate: (view: View) => void;
  count: number;
}) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="HANGAR, panoramica">
        <div className="brand-mark">
          H<span />
        </div>
        <div>
          HANGAR<small>GUNDAM ASSEMBLE BUILDER</small>
        </div>
      </a>
      <div className="workspace-tag">
        <span className="live-dot" /> WORKSPACE LOCALE <span>V.01</span>
      </div>
      <p className="nav-label">CENTRO DI COMANDO</p>
      <nav aria-label="Navigazione principale">
        {navigation.map(({ view: target, label, icon: Icon }) => (
          <a
            key={target}
            href={`#${target}`}
            className={`nav-item ${view === target ? "active" : ""}`}
            aria-current={view === target ? "page" : undefined}
          >
            <Icon size={18} strokeWidth={1.6} />
            <span>{label}</span>
            {target === "library" && count > 0 ? (
              <span className="nav-count">{count}</span>
            ) : view === target ? (
              <ChevronRight size={14} />
            ) : null}
          </a>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button
          className={`nav-item ${view === "guide" ? "active" : ""}`}
          onClick={() => navigate("guide")}
        >
          <BookOpen size={18} />
          <span>Guida & fonti</span>
          <ChevronRight size={14} />
        </button>
        <div className="local-card">
          <div className="local-icon">
            <Database size={18} />
          </div>
          <strong>Il tuo hangar. I tuoi dati.</strong>
          <p>
            Tutto resta in questo browser.
            <br />
            Nessun account necessario.
          </p>
          <span>
            <WifiOff size={12} /> 100% LOCALE
          </span>
        </div>
        <p className="sidebar-disclaimer">
          FAN-MADE · NON UFFICIALE
          <br />
          Per il gioco di miniature, non il TCG.
        </p>
      </div>
    </aside>
  );
}
