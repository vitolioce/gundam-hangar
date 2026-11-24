import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useEffect, useRef, useState } from "react";
import { Download, Upload, Plus, RotateCcw, Eye, EyeOff, Search, SlidersHorizontal, Palette } from "lucide-react";
import type { Card, Build } from "../domain/schemas";
import { createCardDraft, editableCatalog, exportCatalog, MAX_CATALOG_BYTES, mergeCatalogImport, parseEditorFile, restoreCardEdit, saveCardEdit, saveFactionColors, setCardHidden } from "../domain/catalog-editor";
import { downloadJson } from "../lib/files";
import type { useCatalog } from "../hooks/useCatalog";
import { Button, Dialog, SectionHeading } from "./ui";
import CardEditor, { normalizeEditorCard } from "./CardEditor";
import FactionColorEditor from "./FactionColorEditor";
import { makeSiteUpdate } from "../domain/site-update";

type CatalogManager = ReturnType<typeof useCatalog>;
type Selection = { type: "select"; id: string } | { type: "new"; kind: Card["kind"] };
export default function Admin({ baseCards, manager, builds, onDirtyChange }: { baseCards: Card[]; manager: CatalogManager; builds: Build[]; onDirtyChange: (dirty: boolean) => void }) {
  useLocale();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [selectedId, setSelectedId] = useState(baseCards[0]?.id ?? "");
  const [newCard, setNewCard] = useState<Card | null>(null);
  const [dirty, setDirty] = useState(false);
  const [colorsDirty, setColorsDirty] = useState(false);
  const [colorsRevision, setColorsRevision] = useState(0);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<Selection | null>(null);
  const [action, setAction] = useState<"restore" | "reset" | "hide" | null>(null);
  const [incoming, setIncoming] = useState<ReturnType<typeof parseEditorFile> | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const selected = newCard ?? manager.allCards.find(c => c.id === selectedId) ?? manager.allCards[0];
  const hidden = selected ? manager.edits.hiddenIds.includes(selected.id) : false;
  const original = selected ? baseCards.find(c => c.id === selected.id) : undefined;
  const changedIds = new Set(manager.edits.cards.map(c => c.id));
  const usage = selected ? builds.filter(b => b.entries.some(e => e.cardId === selected.id)).length : 0;
  const disabled = !manager.ready || manager.blocked;
  const hasUnsaved = dirty || colorsDirty;
  useEffect(() => onDirtyChange(hasUnsaved), [hasUnsaved, onDirtyChange]);
  const filtered = manager.allCards.filter(c => (!kind || c.kind === kind) && `${c.name} ${c.code ?? ""} ${c.id}`.toLocaleLowerCase("en").includes(query.toLocaleLowerCase("en"))).sort((a,b) => a.name.localeCompare(b.name,"en"));
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => { if (hasUnsaved) event.preventDefault(); };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [hasUnsaved]);
  function perform(selection: Selection) {
    if (colorsDirty) { setColorsDirty(false); setColorsRevision(r=>r+1); }
    if (selection.type === "new") { setNewCard(createCardDraft(selection.kind)); setDirty(true); }
    else { setSelectedId(selection.id); setNewCard(null); setDirty(false); }
    setRevision(r=>r+1); setError(""); setNotice("");
  }
  function choose(selection: Selection) { if (hasUnsaved) setPending(selection); else perform(selection); }
  function safe(action: () => void) {
    try { action(); setError(""); } catch (cause) { setError(cause instanceof Error ? cause.message : "The operation could not be completed."); }
  }
  function save(card: Card) {
    manager.update(saveCardEdit(baseCards, manager.edits, normalizeEditorCard(card)));
    setSelectedId(card.id); setNewCard(null); setDirty(false); setRevision(r=>r+1);
    setNotice("Card saved. Catalogs and builders have been updated."); setError("");
  }
  async function importFile(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (file.size > MAX_CATALOG_BYTES) throw new Error("File too large: maximum 20 MB.");
      const parsed = parseEditorFile(await file.text());
      const candidate = parsed.kind === "backup" ? parsed.edits : mergeCatalogImport(baseCards, manager.edits, parsed.cards);
      editableCatalog(baseCards, candidate);
      setIncoming(parsed);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read the file."); }
  }
  function finishAction() {
    if (action === "reset") { manager.reset(); setNewCard(null); setDirty(false); setRevision(r=>r+1); setNotice("Default catalog restored."); }
    else if (selected && action === "restore") { manager.update(restoreCardEdit(manager.edits, selected.id)); setDirty(false); setRevision(r=>r+1); setNotice("Default card data restored."); }
    else if (selected && action === "hide") { manager.update(setCardHidden(manager.edits, selected.id, true)); setNotice("Card hidden from catalogs. You can show it again here."); }
    setAction(null);
  }
  return <>
    <SectionHeading eyebrow={t("admin.data.management.local")} title={t("admin.administration")}><span className="badge"><SlidersHorizontal size={14} />{t("admin.catalog.editor")}</span></SectionHeading>
    <p className="page-intro">{t("admin.edit.unit.cards.and.tactics.cards.changes.stay.in")}</p>
    <div className="admin-notice"><strong>{t("admin.update.the.public.site")}</strong><p>{t("admin.save.your.cards.and.colors.then.export.the.site")}</p><Button disabled={disabled || hasUnsaved} onClick={() => safe(() => downloadJson(makeSiteUpdate(baseCards,manager.edits),"hangar-site-update.json"))}><Download size={16}/>{t("admin.export.site.update")}</Button></div>
    <div className="admin-overview"><div><strong>{manager.cards.filter(c=>c.kind === "unit").length}<small>{t("admin.visible.units")}</small></strong><strong>{manager.cards.filter(c=>c.kind === "tactics").length}<small>{t("admin.visible.tactics")}</small></strong><strong>{manager.edits.cards.length}<small>{t("admin.custom.cards")}</small></strong><strong>{manager.edits.hiddenIds.length}<small>{t("admin.hidden")}</small></strong></div><p>{t("admin.save.each.card.with.save.card.export.a.backup")}</p></div>
    <div className="admin-toolbar"><Button variant="primary" disabled={disabled} onClick={() => choose({ type:"new", kind:"unit" })}><Plus size={16} />{t("admin.new.unit")}</Button><Button disabled={disabled} onClick={() => choose({ type:"new", kind:"tactics" })}><Plus size={16} />{t("admin.new.tactics.card")}</Button><Button disabled={disabled || hasUnsaved} onClick={() => input.current?.click()}><Upload size={16} />{t("admin.import.json")}</Button><Button disabled={!manager.ready} onClick={() => downloadJson(manager.edits, "hangar-catalog-backup.json")}><Download size={16} />{t("admin.export.backup")}</Button><Button disabled={!manager.ready} onClick={() => downloadJson(exportCatalog(manager.cards),"hangar-catalog.json")}><Download size={16} />{t("admin.export.catalog")}</Button></div>
    <details className="admin-tools"><summary>{t("admin.separate.exports.and.reset")}</summary><div className="admin-toolbar"><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "unit")),"units.json")}>{t("admin.export.unit.cards")}</Button><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "tactics")),"tactics.json")}>{t("admin.export.tactics.cards")}</Button><Button disabled={!manager.ready || hasUnsaved} variant="ghost" onClick={() => setAction("reset")}><RotateCcw size={15} />{t("admin.reset.to.default.catalog")}</Button></div><p>{t("admin.the.backup.contains.your.changes.hidden.cards.and.faction")}</p></details>
    <details className="admin-tools faction-colors-panel"><summary><Palette size={17}/>{t("admin.faction.colors")}</summary><FactionColorEditor key={`${colorsRevision}-${JSON.stringify(manager.edits.factionColors)}`} cards={manager.allCards} saved={manager.edits.factionColors} disabled={disabled} onDirty={setColorsDirty} onSave={colors => { manager.update(saveFactionColors(manager.edits,colors)); setColorsDirty(false); setNotice("Colors saved. All faction badges have been updated."); setError(""); }} /></details>
    {manager.error && <div className="admin-error" role="alert"><p>{localizeNotice(manager.error)}</p>{manager.blocked && <div className="admin-toolbar"><Button onClick={manager.recoverRaw}>{t("admin.export.original.saved.data")}</Button><Button onClick={() => setAction("reset")}>{t("admin.reset.to.default.catalog")}</Button></div>}</div>}
    {notice && <p className="admin-notice" role="status">{localize(notice)}</p>}{error && <p className="admin-error" role="alert">{localizeNotice(error)}</p>}
    <div className="admin-layout"><aside className="admin-list-panel" aria-label={t("admin.cards.to.edit")}><label className="search-field"><Search size={17}/><span className="sr-only">{t("admin.search.cards.to.edit")}</span><input placeholder={t("admin.search.name.code.or.id")} value={query} onChange={e=>setQuery(e.target.value)} /></label><label className="admin-field"><span className="sr-only">{t("admin.card.type.to.edit")}</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="">{t("admin.units.and.tactics")}</option><option value="unit">{t("admin.unit.cards")}</option><option value="tactics">{t("admin.tactics.cards")}</option></select></label><p className="admin-hint">{filtered.length} {t("admin.cards.including.hidden.cards")}</p><div className="admin-card-list">{filtered.map(c=><button key={c.id} type="button" className={`admin-card-row${selected?.id === c.id ? " selected" : ""}`} aria-pressed={selected?.id === c.id} onClick={()=>choose({type:"select",id:c.id})}><span>{c.name}</span><small>{localize(c.kind === "unit" ? "UNIT" : "TACTICS")}{localize(changedIds.has(c.id) ? " · EDITED" : "")}{localize(manager.edits.hiddenIds.includes(c.id) ? " · HIDDEN" : "")}</small></button>)}{!filtered.length && <p className="admin-hint">{t("admin.no.matching.cards")}</p>}</div></aside>
    <div className="admin-editor-panel">{selected ? <><div className="admin-card-actions"><span className="admin-hint">{localize(usage ? t("admin.used.in.p0.saved.builds", { p0: usage }) : "Not used in saved builds.")}{localize(hidden ? " Hidden from catalogs." : "")}</span><div>{!newCard && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={() => hidden ? safe(()=>manager.update(setCardHidden(manager.edits,selected.id,false))) : setAction("hide")}>{hidden ? <Eye size={16}/> : <EyeOff size={16}/>} {localize(hidden ? "Show card" : "Hide card")}</Button>}{original && changedIds.has(selected.id) && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={()=>setAction("restore")}><RotateCcw size={16}/>{t("admin.reset.card")}</Button>}</div></div><CardEditor key={`${selected.id}-${revision}`} card={selected} isNew={!!newCard} disabled={disabled} onSave={save} onDirty={setDirty} onCancel={()=>{setDirty(false);setNewCard(null);setRevision(r=>r+1);}} /></> : <p className="admin-hint">{t("admin.create.a.card.to.get.started")}</p>}</div></div>
    <input ref={input} className="sr-only" type="file" accept=".json,application/json" aria-label={t("admin.import.catalog.or.json.backup")} onChange={e=>{void importFile(e.target.files?.[0]);e.target.value="";}} />
    {pending && <Dialog title={t("admin.unsaved.changes")} onClose={()=>setPending(null)}><p className="dialog-copy">{t("admin.save.the.card.and.colors.before.changing.your.selection")}</p><div className="admin-toolbar"><Button onClick={()=>setPending(null)}>{t("admin.back.to.card")}</Button><Button variant="danger" onClick={()=>{perform(pending);setPending(null);}}>{t("admin.discard.and.continue")}</Button></div></Dialog>}
    {action && <Dialog title={localize(action === "reset" ? "Reset to the default catalog?" : action === "restore" ? "Reset this card?" : "Hide this card?")} onClose={()=>setAction(null)}><p className="dialog-copy">{localize(action === "reset" ? "Your changes, custom cards, colors, and visibility settings will be removed from this browser. Export a backup first. Builds will remain saved, but any removed custom cards will no longer be available." : action === "restore" ? "This card will return to the project’s default JSON data. Builds will remain saved." : t("admin.this.card.will.be.hidden.from.catalogs.and.builders", { p0: usage ? t("admin.it.is.used.in.p0.builds.references.will.remain.saved", { p0: usage }) : "" }))}</p><div className="admin-toolbar">{action === "reset" && <Button onClick={()=>downloadJson(manager.edits,"hangar-catalog-backup.json")}>{t("admin.export.backup")}</Button>}<Button onClick={()=>setAction(null)}>{t("admin.cancel")}</Button><Button variant="danger" onClick={()=>safe(finishAction)}>{localize(action === "hide" ? "Hide" : "Reset")}</Button></div></Dialog>}
    {incoming && <Dialog title={localize(incoming.kind === "backup" ? "Restore catalog backup" : "Import catalog")} onClose={()=>setIncoming(null)}><p className="dialog-copy">{localize(incoming.kind === "backup" ? t("admin.the.backup.will.replace.your.local.changes.with.p0", { p0: incoming.edits.cards.length, p1: incoming.edits.hiddenIds.length, p2: Object.keys(incoming.edits.factionColors).length }) : t("admin.p0.cards.will.be.added.or.updated.by.id", { p0: incoming.cards.length }))}</p>{error && <p className="admin-error" role="alert">{localizeNotice(error)}</p>}<div className="admin-toolbar"><Button onClick={()=>setIncoming(null)}>{t("admin.cancel")}</Button><Button variant="primary" onClick={()=>safe(()=>{manager.update(incoming.kind === "backup" ? incoming.edits : mergeCatalogImport(baseCards,manager.edits,incoming.cards));setIncoming(null);setNewCard(null);setRevision(r=>r+1);setNotice("Import complete. Catalogs and builders have been updated.");})}>{t("admin.confirm.import")}</Button></div></Dialog>}
  </>;
}

