import { useState } from "react";
import {
  Blocks,
  Command,
  Copy,
  Download,
  Folder,
  Plus,
  Search,
  Trash2,
  Upload,
  ArrowUpRight,
} from "lucide-react";
import type { Build, BuildKind } from "../domain/schemas";
import { makeArchive, totalCards } from "../domain/builds";
import { downloadJson } from "../lib/files";
import { Button, Dialog, EmptyState, SectionHeading } from "./ui";
export default function Library({
  builds,
  onOpen,
  onCreate,
  onDelete,
  onDuplicate,
  onImport,
}: {
  builds: Build[];
  onOpen: (build: Build) => void;
  onCreate: (kind: BuildKind) => void;
  onDelete: (id: string) => void;
  onDuplicate: (build: Build) => void;
  onImport: () => void;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [deleting, setDeleting] = useState<Build | null>(null);
  const filtered = builds
    .filter(
      (build) =>
        (kind === "all" || build.kind === kind) &&
        build.name
          .toLocaleLowerCase("it")
          .includes(query.toLocaleLowerCase("it")),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <SectionHeading
        eyebrow="LE TUE IDEE / SEMPRE A PORTATA DI MANO"
        title="IL MIO ARCHIVIO"
      >
        <div className="flex flex-wrap gap-2">
          <Button onClick={onImport}>
            <Upload size={16} />
            Importa
          </Button>
          <Button
            disabled={!builds.length}
            onClick={() =>
              downloadJson(makeArchive(builds), "hangar-archivio.json")
            }
          >
            <Download size={16} />
            Esporta tutto
          </Button>
        </div>
      </SectionHeading>
      <p className="page-intro">
        Squadre e tactics deck salvati in questo browser. Esporta un backup per
        portarli con te.
      </p>
      <div className="catalog-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">Cerca build</span>
          <input
            placeholder="Cerca una build…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="filter-select">
          <span className="sr-only">Tipo di build</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="all">Tutte le build</option>
            <option value="squad">Squadre</option>
            <option value="deck">Tactics deck</option>
          </select>
        </label>
        <span className="mono">{filtered.length} BUILD</span>
      </div>
      {!filtered.length ? (
        <EmptyState
          title={
            builds.length ? "Nessuna build trovata" : "Il tuo archivio è pronto"
          }
          description={
            builds.length
              ? "Modifica la ricerca o il filtro per ritrovare la tua build."
              : "Crea una squadra, prepara un deck oppure importa un file JSON di HANGAR."
          }
        >
          <Button variant="primary" onClick={() => onCreate("squad")}>
            <Plus size={16} />
            Crea una squadra
          </Button>
          <Button onClick={() => onCreate("deck")}>
            <Plus size={16} />
            Crea un deck
          </Button>
        </EmptyState>
      ) : (
        <div className="library-grid">
          {filtered.map((build) => (
            <article className="library-card" key={build.id}>
              <div className="library-card-top">
                {build.kind === "squad" ? (
                  <Blocks size={24} />
                ) : (
                  <Command size={24} />
                )}
                <span className="badge">
                  {build.kind === "squad" ? "SQUADRA" : "TACTICS DECK"}
                </span>
              </div>
              <button className="library-name" onClick={() => onOpen(build)}>
                <h2>{build.name}</h2>
                <ArrowUpRight size={18} />
              </button>
              <p>
                {totalCards(build)} {build.kind === "squad" ? "unità" : "carte"}
                <span>·</span>Bozza non verificata
              </p>
              <small>
                Modificata il{" "}
                {new Date(build.updatedAt).toLocaleDateString("it-IT")}
              </small>
              <div className="library-actions">
                <Button onClick={() => onOpen(build)}>
                  <Folder size={15} />
                  Apri
                </Button>
                <Button
                  variant="ghost"
                  title="Duplica build"
                  aria-label={`Duplica ${build.name}`}
                  onClick={() => onDuplicate(build)}
                >
                  <Copy size={16} />
                </Button>
                <Button
                  variant="ghost"
                  title="Esporta build"
                  aria-label={`Esporta ${build.name}`}
                  onClick={() =>
                    downloadJson(makeArchive([build]), "hangar-build.json")
                  }
                >
                  <Download size={16} />
                </Button>
                <Button
                  variant="ghost"
                  title="Elimina build"
                  aria-label={`Elimina ${build.name}`}
                  onClick={() => setDeleting(build)}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {deleting && (
        <Dialog
          title="Eliminare questa build?"
          onClose={() => setDeleting(null)}
        >
          <p className="dialog-copy">
            «{deleting.name}» verrà rimossa dall’archivio locale. Puoi
            esportarla prima di procedere.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() =>
                downloadJson(makeArchive([deleting]), "hangar-build.json")
              }
            >
              <Download size={16} />
              Esporta prima
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              Elimina build
            </Button>
            <Button onClick={() => setDeleting(null)}>Annulla</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
