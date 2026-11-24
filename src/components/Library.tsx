import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useState } from "react";
import { ArrowUpRight, Blocks, Command, Copy, Download, Folder, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
import { makeArchive, linkedBuilds } from "../domain/builds";
import { downloadJson } from "../lib/files";
import { BuildPreview, BuildProgress } from "./BuildPreview";
import { Button, Dialog, EmptyState, SectionHeading } from "./ui";
import "../styles/home-archive.css";

export default function Library({ builds, cards = [], onOpen, onEdit, onCreate, onDelete, onDuplicate, onImport }: {
  builds: Build[]; cards?: Card[]; onOpen: (build: Build) => void; onEdit: (build: Build) => void; onCreate: (kind: BuildKind) => void;
  onDelete: (id: string) => void; onDuplicate: (build: Build) => void; onImport: () => void;
}) {
  useLocale();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [deleting, setDeleting] = useState<Build | null>(null);
  const matches = (build: Build) => build.name.toLocaleLowerCase("en").includes(query.trim().toLocaleLowerCase("en"));
  const squads = builds.filter(build => build.kind === "squad");
  const decks = builds.filter(build => build.kind === "deck");
  const filtered = builds.filter(build => (kind === "all" || build.kind === kind) && matches(build));
  const groups = squads.map(squad => {
    const linked = decks.filter(deck => deck.squadId === squad.id);
    const visibleDecks = kind === "squad" ? [] : linked.filter(deck => matches(deck) || (kind === "all" && matches(squad)));
    const visible = (kind !== "deck" && matches(squad)) || visibleDecks.length > 0;
    return { squad, decks: visibleDecks, visible, updatedAt: [squad.updatedAt, ...visibleDecks.map(deck => deck.updatedAt)].sort().at(-1)! };
  }).filter(group => group.visible).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const orphans = decks.filter(deck => !squads.some(squad => squad.id === deck.squadId) && kind !== "squad" && matches(deck));
  function actions(build: Build, showOpen = true) {
    return <div className="archive-build-actions">
      {showOpen && <Button onClick={() => onOpen(build)}><Folder size={15} />{localize(build.kind === "deck" ? "Open deck" : "Open squad")}</Button>}
      <Button aria-label={t("library.edit.p0.p1", { p0: build.kind, p1: build.name })} onClick={() => onEdit(build)}><Pencil size={15} />{localize(build.kind === "deck" ? "Edit deck" : "Edit squad")}</Button>
      <Button variant="ghost" title={t("library.duplicate.build.and.linked.builds")} aria-label={t("library.duplicate.p0", { p0: build.name })} onClick={() => onDuplicate(build)}><Copy size={16} /></Button>
      <Button variant="ghost" title={t("library.export.build.and.linked.builds")} aria-label={t("library.export.p0", { p0: build.name })} onClick={() => downloadJson(makeArchive(linkedBuilds(build, builds)), "hangar-build.json")}><Download size={16} /></Button>
      <Button variant="ghost" title={t("library.delete.build")} aria-label={t("library.delete.p0", { p0: build.name })} onClick={() => setDeleting(build)}><Trash2 size={16} /></Button>
    </div>;
  }
  return <div className="archive-workspace">
    <SectionHeading eyebrow={t("library.your.ideas.always.within.reach")} title={t("library.my.archive")}><div className="archive-toolbar-actions">
      <Button variant="primary" onClick={() => onCreate("squad")}><Plus size={16} />{t("app.new.squad")}</Button>
      <Button onClick={onImport}><Upload size={16} />{t("library.import")}</Button>
      <Button disabled={!builds.length} onClick={() => downloadJson(makeArchive(builds), "hangar-archive.json")}><Download size={16} />{t("library.export.all")}</Button>
    </div></SectionHeading>
    <p className="page-intro">{t("library.your.squads.and.their.tactics.decks.together.saved.in")}</p>
    <div className="catalog-toolbar archive-search">
      <label className="search-field"><Search size={17} /><span className="sr-only">{t("library.search.builds")}</span><input placeholder={t("library.search.a.squad.or.tactics.deck")} value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label className="filter-select"><span className="sr-only">{t("library.build.type")}</span><select value={kind} onChange={event => setKind(event.target.value)}><option value="all">{t("library.all.builds")}</option><option value="squad">{t("library.squads")}</option><option value="deck">{t("library.tactics.decks")}</option></select></label>
      <span className="archive-result-count">{filtered.length} {localize(filtered.length === 1 ? "build" : "builds")}</span>
    </div>
    {!groups.length && !orphans.length ? <EmptyState title={localize(builds.length ? "No builds found" : "Your archive is ready")} description={localize(builds.length ? "Change the search or filter to find your build." : "Create a squad or import a HANGAR JSON file to get started.")}>
      <Button variant="primary" onClick={() => onCreate("squad")}><Plus size={16} />{t("builder.create.a.squad")}</Button><Button onClick={() => onCreate("deck")}><Command size={16} />{t("library.create.a.deck")}</Button>
    </EmptyState> : <div className="archive-groups">
      {groups.map(({ squad, decks: linked }) => <article key={squad.id} className="archive-squad-group">
        <div className="archive-squad-heading"><div className="archive-squad-information"><span className="archive-build-kind"><Blocks size={17} />{t("buildsummary.squad")}</span>
          <button className="archive-build-name" onClick={() => onOpen(squad)}><h2>{squad.name}</h2><ArrowUpRight size={17} /></button>
          <BuildProgress build={squad} cards={cards} builds={builds} /><small>{t("library.updated")} {localize(new Date(squad.updatedAt).toLocaleDateString("en-GB"))}</small>
        </div><BuildPreview build={squad} cards={cards} builds={builds} /></div>
        {localize(actions(squad))}
        {kind !== "squad" && <div className="archive-linked-decks"><div className="archive-linked-label"><Command size={15} />{linked.length} {t("library.linked")} {localize(linked.length === 1 ? "deck" : "decks")}</div>
          {linked.length ? linked.map(deck => <section className="archive-deck-row" key={deck.id} aria-label={t("library.tactics.deck.p0", { p0: deck.name })}><div>
            <button className="archive-build-name" onClick={() => onOpen(deck)}><h3>{deck.name}</h3><ArrowUpRight size={15} /></button><BuildProgress build={deck} cards={cards} builds={builds} />
          </div>{localize(actions(deck))}</section>) : <p className="archive-no-decks">{localize(query ? "No matching tactics decks." : "No tactics deck yet. Edit this squad and switch to Tactics to start one.")}</p>}
        </div>}
      </article>)}
      {orphans.length > 0 && <section className="archive-orphans" aria-label={t("library.decks.needing.a.squad")}><h2>{t("library.decks.needing.a.squad.2")}</h2><p>{t("library.these.decks.are.preserved.edit.one.to.choose.its")}</p>
        {orphans.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(deck => <article className="archive-deck-row" key={deck.id}><div><button className="archive-build-name" onClick={() => onOpen(deck)}><h3>{deck.name}</h3><ArrowUpRight size={16} /></button><BuildProgress build={deck} cards={cards} builds={builds} /></div><div className="archive-orphan-actions"><Button onClick={() => onEdit(deck)}>{t("buildsummary.choose.squad")}<ArrowUpRight size={15} /></Button>{localize(actions(deck))}</div></article>)}
      </section>}
    </div>}
    {deleting && <Dialog title={t("library.delete.this.build")} onClose={() => setDeleting(null)}><p className="dialog-copy">“{deleting.name}{t("library.will.be.removed.from.your.local.archive.you.can")}{localize(deleting.kind === "squad" && " Its decks will be preserved and will need a new squad link.")}</p>
      <div className="flex flex-wrap gap-2"><Button onClick={() => downloadJson(makeArchive(linkedBuilds(deleting, builds)), "hangar-build.json")}><Download size={16} />{t("library.export.first")}</Button><Button variant="danger" onClick={() => { onDelete(deleting.id); setDeleting(null); }}>{t("library.delete.build")}</Button><Button onClick={() => setDeleting(null)}>{t("admin.cancel")}</Button></div>
    </Dialog>}
  </div>;
}
