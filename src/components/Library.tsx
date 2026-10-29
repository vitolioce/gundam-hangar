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
import { makeArchive, totalCards, linkedBuilds } from "../domain/builds";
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
          .toLocaleLowerCase("en")
          .includes(query.toLocaleLowerCase("en")),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <SectionHeading
        eyebrow="YOUR IDEAS / ALWAYS WITHIN REACH"
        title="MY ARCHIVE"
      >
        <div className="flex flex-wrap gap-2">
          <Button onClick={onImport}>
            <Upload size={16} />
            Import
          </Button>
          <Button
            disabled={!builds.length}
            onClick={() =>
              downloadJson(makeArchive(builds), "hangar-archive.json")
            }
          >
            <Download size={16} />
            Export all
          </Button>
        </div>
      </SectionHeading>
      <p className="page-intro">
        Squads and tactics decks saved in this browser. Export a backup to take them with you.
      </p>
      <div className="catalog-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">Search builds</span>
          <input
            placeholder="Search for a build…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="filter-select">
          <span className="sr-only">Build type</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="all">All builds</option>
            <option value="squad">Squads</option>
            <option value="deck">Tactics deck</option>
          </select>
        </label>
        <span className="mono">{filtered.length} BUILD</span>
      </div>
      {!filtered.length ? (
        <EmptyState
          title={
            builds.length ? "No builds found" : "Your archive is ready"
          }
          description={
            builds.length
              ? "Change the search or filter to find your build."
              : "Create a squad, prepare a deck, or import a HANGAR JSON file."
          }
        >
          <Button variant="primary" onClick={() => onCreate("squad")}>
            <Plus size={16} />
            Create a squad
          </Button>
          <Button onClick={() => onCreate("deck")}>
            <Plus size={16} />
            Create a deck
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
                  {build.kind === "squad" ? "SQUAD" : "TACTICS DECK"}
                </span>
              </div>
              <button className="library-name" onClick={() => onOpen(build)}>
                <h2>{build.name}</h2>
                <ArrowUpRight size={18} />
              </button>
              <p>
                {totalCards(build)} {build.kind === "squad" ? "units" : "cards"}
                <span>·</span>{build.kind === "deck" ? (builds.find(item => item.id === build.squadId && item.kind === "squad")?.name ?? "Squad link required") : `${builds.filter(item => item.kind === "deck" && item.squadId === build.id).length} linked decks`}
              </p>
              <small>
                Last updated{" "}
                {new Date(build.updatedAt).toLocaleDateString("en-GB")}
              </small>
              <div className="library-actions">
                <Button onClick={() => onOpen(build)}>
                  <Folder size={15} />
                  Open
                </Button>
                <Button
                  variant="ghost"
                  title="Duplicate build and linked builds"
                  aria-label={`Duplicate ${build.name}`}
                  onClick={() => onDuplicate(build)}
                >
                  <Copy size={16} />
                </Button>
                <Button
                  variant="ghost"
                  title="Export build"
                  aria-label={`Export ${build.name}`}
                  onClick={() =>
                    downloadJson(makeArchive(linkedBuilds(build,builds)), "hangar-build.json")
                  }
                >
                  <Download size={16} />
                </Button>
                <Button
                  variant="ghost"
                  title="Delete build"
                  aria-label={`Delete ${build.name}`}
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
          title="Delete this build?"
          onClose={() => setDeleting(null)}
        >
          <p className="dialog-copy">
            «{deleting.name}” will be removed from your local archive. You can export it before continuing.
            {deleting.kind === "squad" && " Its decks will be preserved and will need a new squad link."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() =>
                downloadJson(makeArchive(linkedBuilds(deleting,builds)), "hangar-build.json")
              }
            >
              <Download size={16} />
              Export first
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onDelete(deleting.id);
                setDeleting(null);
              }}
            >
              Delete build
            </Button>
            <Button onClick={() => setDeleting(null)}>Cancel</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
