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
  WifiOff,
} from "lucide-react";
import type { View } from "./App";
const navigation = [
  { view: "overview", label: "Overview", icon: LayoutDashboard },
  { view: "units", label: "Unit Cards", icon: Shield },
  { view: "tactics", label: "Tactics Cards", icon: Layers },
  { view: "squad", label: "Squad & Tactics Builder", icon: Blocks },
  { view: "match", label: "Battle Companion", icon: Swords },
  { view: "library", label: "My archive", icon: Folder },
  ...(import.meta.env.DEV ? [{ view: "admin", label: "Administration", icon: SlidersHorizontal } as const] : []),
] as const;
export default function Sidebar({
  view,
  navigate,
  count,
  adminEnabled = import.meta.env.DEV,
}: {
  view: View;
  navigate: (view: View) => void;
  count: number;
  adminEnabled?: boolean;
}) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="HANGAR, overview">
        <div className="brand-mark">
          H<span />
        </div>
        <div>
          HANGAR<small>GUNDAM ASSEMBLE BUILDER</small>
        </div>
      </a>
      <div className="workspace-tag">
        <span className="live-dot" /> LOCAL WORKSPACE <span>V.01</span>
      </div>
      <p className="nav-label">COMMAND CENTER</p>
      <nav aria-label="Main navigation">
        {navigation.filter(item => adminEnabled || item.view !== "admin").map(({ view: target, label, icon: Icon }) => (
          <a
            key={target}
            href={`#${target}`}
            className={`nav-item ${view === target || (target === "squad" && view === "deck") ? "active" : ""}`}
            aria-current={view === target || (target === "squad" && view === "deck") ? "page" : undefined}
          >
            <Icon size={18} strokeWidth={1.6} />
            <span>{label}</span>
            {target === "library" && count > 0 ? (
              <span className="nav-count">{count}</span>
            ) : view === target || (target === "squad" && view === "deck") ? (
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
          <span>Guide & sources</span>
          <ChevronRight size={14} />
        </button>
        <div className="local-card">
          <div className="local-icon">
            <Database size={18} />
          </div>
          <strong>Your hangar. Your data.</strong>
          <p>
            Everything stays in this browser.
            <br />
            Your squads and decks stay yours.
          </p>
          <span>
            <WifiOff size={12} /> 100% LOCAL
          </span>
        </div>
        <p className="sidebar-disclaimer">
          FAN-MADE · UNOFFICIAL
          <br />
          For the miniatures game, not the TCG.
        </p>
      </div>
    </aside>
  );
}
