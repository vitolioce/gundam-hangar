import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Download,
  HardDrive,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { cards as baseCards } from "../domain/catalog";
import {
  createBuild,
  makeArchive,
  mergeArchive,
  parseArchive,
  setQuantity,
} from "../domain/builds";
import type { Build, BuildKind, Card } from "../domain/schemas";
import { useArchive } from "../hooks/useArchive";
import { useCatalog } from "../hooks/useCatalog";
import { downloadJson } from "../lib/files";
import Sidebar from "./Sidebar";
import Dashboard from "./Dashboard";
import Catalog, { CardDetails } from "./Catalog";
import Builder from "./Builder";
import Library from "./Library";
import Guide from "./Guide";
import { resolveView, viewLabels as labels, type View } from "../domain/navigation";
import { FactionColorsProvider } from "./FactionColorsContext";
import { Button, Dialog } from "./ui";

export type { View } from "../domain/navigation";
// Vite removes this import entirely from production builds, including previews.
const Admin = import.meta.env.DEV ? lazy(() => import("./Admin")) : null;
const ADMIN_ENABLED = import.meta.env.DEV;
function hashView(): View {
  return resolveView(window.location.hash, ADMIN_ENABLED);
}

export default function App() {
  const [view, setView] = useState<View>("overview");
  const [selected, setSelected] = useState<Partial<Record<BuildKind, string>>>(
    {},
  );
  const [detail, setDetail] = useState<Card | null>(null);
  const [message, setMessage] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const archive = useArchive();
  const catalog = useCatalog(baseCards, ADMIN_ENABLED);
  const cards = catalog.cards;
  const catalogDirty = useRef(false);
  const [pendingNavigation, setPendingNavigation] = useState<View | null>(null);
  useEffect(() => {
    const handle = () => {
      const target = hashView();
      if (!ADMIN_ENABLED && window.location.hash === "#admin") {
        window.history.replaceState(null, "", "#overview");
      }
      if (catalogDirty.current && target !== "admin") {
        window.history.replaceState(null, "", "#admin");
        setPendingNavigation(target);
        return;
      }
      setView(target);
      window.scrollTo({ top: 0 });
    };
    handle();
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  useEffect(() => {
    document.title = `${labels[view]} — HANGAR`;
  }, [view]);
  function navigate(target: View) {
    window.location.hash = resolveView(target, ADMIN_ENABLED);
  }
  function safe(action: () => void) {
    try {
      action();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Operazione non riuscita.",
      );
    }
  }
  function active(kind: BuildKind) {
    return (
      archive.builds.find(
        (build) => build.id === selected[kind] && build.kind === kind,
      ) ?? archive.builds.find((build) => build.kind === kind)
    );
  }
  function open(build: Build) {
    setSelected((current) => ({ ...current, [build.kind]: build.id }));
    navigate(build.kind);
  }
  function create(kind: BuildKind) {
    safe(() => {
      if (archive.builds.length >= 500)
        throw new Error("Archivio pieno: esporta o elimina una build.");
      const build = createBuild(kind);
      archive.update([build, ...archive.builds]);
      open(build);
    });
  }
  function change(build: Build) {
    safe(() => {
      const normalized = {
        ...build,
        name: build.name.trim()
          ? build.name
          : build.kind === "squad"
            ? "Nuova squadra"
            : "Nuovo tactics deck",
      };
      archive.update(
        archive.builds.map((item) =>
          item.id === build.id ? normalized : item,
        ),
      );
    });
  }
  function addFromDetail(card: Card) {
    safe(() => {
      const kind: BuildKind = card.kind === "unit" ? "squad" : "deck";
      const existing = active(kind);
      if (!existing && archive.builds.length >= 500)
        throw new Error("Archivio pieno.");
      const build = existing ?? createBuild(kind);
      const updated = setQuantity(
        build,
        card.id,
        (build.entries.find((entry) => entry.cardId === card.id)?.quantity ??
          0) + 1,
      );
      archive.update(
        existing
          ? archive.builds.map((item) =>
              item.id === build.id ? updated : item,
            )
          : [updated, ...archive.builds],
      );
      setDetail(null);
      open(updated);
    });
  }
  async function importFile(file?: File) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage("File troppo grande: massimo 2 MB.");
      return;
    }
    try {
      const incoming = parseArchive(await file.text());
      archive.update(mergeArchive(archive.builds, incoming));
      navigate("library");
      setMessage(
        `${incoming.builds.length} build importate. Le build esistenti sono state conservate.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Impossibile leggere il file.",
      );
    }
  }
  const sortedBuilds = [...archive.builds].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  return (
    <FactionColorsProvider colors={catalog.edits.factionColors}>
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
          document.getElementById("main-content")?.scrollIntoView();
        }}
      >
        Vai al contenuto
      </a>
      <Sidebar view={view} navigate={navigate} count={archive.builds.length} adminEnabled={ADMIN_ENABLED} />
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span>WORKSPACE</span>
            <ChevronRight size={12} />
            <strong>{labels[view]}</strong>
          </div>
          <div className="topbar-actions">
            <span
              className={`storage-status ${archive.error || catalog.error ? "storage-error" : ""}`}
            >
              <span className="live-dot" />
              {!archive.ready || !catalog.ready
                ? "CARICAMENTO"
                : archive.error || catalog.error
                  ? "SALVATAGGIO DA VERIFICARE"
                  : "DATI IN LOCALE"}
            </span>
            <button
              className="help-button"
              aria-label="Apri guida e fonti"
              onClick={() => navigate("guide")}
            >
              <CircleHelp size={18} />
            </button>
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          {ADMIN_ENABLED && catalog.error && view !== "admin" && <div className="storage-alert" role="alert"><p>{catalog.error}</p><Button onClick={() => navigate("admin")}>Apri amministrazione</Button></div>}
          {archive.error && (
            <div className="storage-alert" role="alert">
              <p>{archive.error}</p>
              <div className="flex flex-wrap gap-2">
                {archive.blocked ? (
                  <>
                    <Button onClick={archive.recoverRaw}>
                      <Download size={14} />
                      Esporta dati originali
                    </Button>
                    <Button onClick={() => setResetOpen(true)}>
                      <RotateCcw size={14} />
                      Reinizializza archivio
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() =>
                      downloadJson(
                        makeArchive(archive.builds),
                        "hangar-recupero.json",
                      )
                    }
                  >
                    Esporta archivio
                  </Button>
                )}
              </div>
            </div>
          )}
          {view === "overview" && (
            <Dashboard
              cards={cards}
              builds={sortedBuilds}
              navigate={navigate}
              create={create}
              open={open}
              onImport={() => input.current?.click()}
            />
          )}
          {(view === "units" || view === "tactics") && (
            <Catalog
              kind={view === "units" ? "unit" : "tactics"}
              cards={cards}
              onDetails={setDetail}
              onAdd={addFromDetail}
              onGuide={() => navigate("guide")}
            />
          )}
          {(view === "squad" || view === "deck") && (
            <Builder
              key={`${view}-${active(view)?.id ?? "empty"}`}
              kind={view}
              build={active(view)}
              cards={cards}
              onChange={change}
              onCreate={create}
              onGuide={() => navigate("guide")}
              onDetails={setDetail}
            />
          )}
          {view === "library" && (
            <Library
              builds={archive.builds}
              onOpen={open}
              onCreate={create}
              onImport={() => input.current?.click()}
              onDelete={(id) =>
                safe(() =>
                  archive.update(
                    archive.builds.filter((build) => build.id !== id),
                  ),
                )
              }
              onDuplicate={(build) =>
                safe(() => {
                  archive.update(
                    mergeArchive(
                      archive.builds,
                      makeArchive([
                        {
                          ...build,
                          name: `${build.name.slice(0, 92)} (copia)`,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString(),
                        },
                      ]),
                    ),
                  );
                  setMessage("Copia creata nell’archivio.");
                })
              }
            />
          )}
          {view === "guide" && <Guide adminEnabled={ADMIN_ENABLED} />}
          {ADMIN_ENABLED && view === "admin" && Admin && <Suspense fallback={<p>Caricamento editor…</p>}><Admin baseCards={baseCards} manager={catalog} builds={archive.builds} onDirtyChange={dirty => { catalogDirty.current = dirty; }} /></Suspense>}
        </main>
        <footer className="footer">
          <span>
            HANGAR <i /> PROGETTO INDIPENDENTE PER GUNDAM ASSEMBLE
          </span>
          <span>
            <HardDrive size={12} /> COSTRUITO PER RESTARE LOCALE
            <ArrowUpRight size={12} />
          </span>
        </footer>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        aria-label="Importa archivio JSON"
        onChange={(event) => {
          void importFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {detail && (
        <CardDetails
          card={detail}
          onClose={() => setDetail(null)}
          onAdd={addFromDetail}
        />
      )}
      {message && (
        <div className="toast" role="status">
          <Upload size={17} />
          <span>{message}</span>
          <button aria-label="Chiudi messaggio" onClick={() => setMessage("")}>
            <X size={17} />
          </button>
        </div>
      )}
      {resetOpen && (
        <Dialog
          title="Reinizializzare l’archivio?"
          onClose={() => setResetOpen(false)}
        >
          <p className="dialog-copy">
            Questa azione sostituisce i dati locali non leggibili con un
            archivio vuoto. Esporta i dati originali prima di procedere.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={archive.recoverRaw}>Esporta dati originali</Button>
            <Button
              variant="danger"
              onClick={() => {
                archive.reset();
                setResetOpen(false);
              }}
            >
              Reinizializza
            </Button>
            <Button onClick={() => setResetOpen(false)}>Annulla</Button>
          </div>
        </Dialog>
      )}
      {pendingNavigation && <Dialog title="Lasciare le modifiche non salvate?" onClose={() => setPendingNavigation(null)}><p className="dialog-copy">Il pannello contiene modifiche non salvate alle schede o ai colori. Torna al pannello per salvarle oppure scartale prima di proseguire.</p><div className="admin-toolbar"><Button onClick={() => setPendingNavigation(null)}>Resta nel pannello</Button><Button variant="danger" onClick={() => { catalogDirty.current = false; window.location.hash = pendingNavigation; setPendingNavigation(null); }}>Scarta e prosegui</Button></div></Dialog>}
    </div>
    </FactionColorsProvider>
  );
}
