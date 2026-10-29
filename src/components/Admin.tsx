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
    <SectionHeading eyebrow="DATA MANAGEMENT / LOCAL" title="ADMINISTRATION"><span className="badge"><SlidersHorizontal size={14} />CATALOG EDITOR</span></SectionHeading>
    <p className="page-intro">Edit Unit Cards and Tactics Cards. Changes stay in this browser and apply to the builders immediately.</p>
    <div className="admin-notice"><strong>Update the public site</strong><p>Save your cards and colors, then export the site update. The file includes the complete visible catalog and colors, without your personal squads or decks. Apply it to the local project before publishing a new version.</p><Button disabled={disabled || hasUnsaved} onClick={() => safe(() => downloadJson(makeSiteUpdate(baseCards,manager.edits),"hangar-site-update.json"))}><Download size={16}/>Export site update</Button></div>
    <div className="admin-overview"><div><strong>{manager.cards.filter(c=>c.kind === "unit").length}<small>Visible units</small></strong><strong>{manager.cards.filter(c=>c.kind === "tactics").length}<small>Visible tactics</small></strong><strong>{manager.edits.cards.length}<small>Custom cards</small></strong><strong>{manager.edits.hiddenIds.length}<small>Hidden</small></strong></div><p>Save each card with “Save card”. Export a backup to keep a copy outside the browser. This panel does not rewrite the project’s JSON files.</p></div>
    <div className="admin-toolbar"><Button variant="primary" disabled={disabled} onClick={() => choose({ type:"new", kind:"unit" })}><Plus size={16} />New unit</Button><Button disabled={disabled} onClick={() => choose({ type:"new", kind:"tactics" })}><Plus size={16} />New tactics card</Button><Button disabled={disabled || hasUnsaved} onClick={() => input.current?.click()}><Upload size={16} />Import JSON</Button><Button disabled={!manager.ready} onClick={() => downloadJson(manager.edits, "hangar-catalog-backup.json")}><Download size={16} />Export backup</Button><Button disabled={!manager.ready} onClick={() => downloadJson(exportCatalog(manager.cards),"hangar-catalog.json")}><Download size={16} />Export catalog</Button></div>
    <details className="admin-tools"><summary>Separate exports and reset</summary><div className="admin-toolbar"><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "unit")),"units.json")}>Export Unit Cards</Button><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "tactics")),"tactics.json")}>Export Tactics Cards</Button><Button disabled={!manager.ready || hasUnsaved} variant="ghost" onClick={() => setAction("reset")}><RotateCcw size={15} />Reset to default catalog</Button></div><p>The backup contains your changes, hidden cards, and faction colors. The catalog export contains all visible cards, including the default cards.</p></details>
    <details className="admin-tools faction-colors-panel"><summary><Palette size={17}/>Faction colors</summary><FactionColorEditor key={`${colorsRevision}-${JSON.stringify(manager.edits.factionColors)}`} cards={manager.allCards} saved={manager.edits.factionColors} disabled={disabled} onDirty={setColorsDirty} onSave={colors => { manager.update(saveFactionColors(manager.edits,colors)); setColorsDirty(false); setNotice("Colors saved. All faction badges have been updated."); setError(""); }} /></details>
    {manager.error && <div className="admin-error" role="alert"><p>{manager.error}</p>{manager.blocked && <div className="admin-toolbar"><Button onClick={manager.recoverRaw}>Export original saved data</Button><Button onClick={() => setAction("reset")}>Reset to default catalog</Button></div>}</div>}
    {notice && <p className="admin-notice" role="status">{notice}</p>}{error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-layout"><aside className="admin-list-panel" aria-label="Cards to edit"><label className="search-field"><Search size={17}/><span className="sr-only">Search cards to edit</span><input placeholder="Search name, code, or ID…" value={query} onChange={e=>setQuery(e.target.value)} /></label><label className="admin-field"><span className="sr-only">Card type to edit</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="">Units and tactics</option><option value="unit">Unit Cards</option><option value="tactics">Tactics Cards</option></select></label><p className="admin-hint">{filtered.length} cards · including hidden cards</p><div className="admin-card-list">{filtered.map(c=><button key={c.id} type="button" className={`admin-card-row${selected?.id === c.id ? " selected" : ""}`} aria-pressed={selected?.id === c.id} onClick={()=>choose({type:"select",id:c.id})}><span>{c.name}</span><small>{c.kind === "unit" ? "UNIT" : "TACTICS"}{changedIds.has(c.id) ? " · EDITED" : ""}{manager.edits.hiddenIds.includes(c.id) ? " · HIDDEN" : ""}</small></button>)}{!filtered.length && <p className="admin-hint">No matching cards.</p>}</div></aside>
    <div className="admin-editor-panel">{selected ? <><div className="admin-card-actions"><span className="admin-hint">{usage ? `Used in ${usage} saved builds.` : "Not used in saved builds."}{hidden ? " Hidden from catalogs." : ""}</span><div>{!newCard && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={() => hidden ? safe(()=>manager.update(setCardHidden(manager.edits,selected.id,false))) : setAction("hide")}>{hidden ? <Eye size={16}/> : <EyeOff size={16}/>} {hidden ? "Show card" : "Hide card"}</Button>}{original && changedIds.has(selected.id) && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={()=>setAction("restore")}><RotateCcw size={16}/>Reset card</Button>}</div></div><CardEditor key={`${selected.id}-${revision}`} card={selected} isNew={!!newCard} disabled={disabled} onSave={save} onDirty={setDirty} onCancel={()=>{setDirty(false);setNewCard(null);setRevision(r=>r+1);}} /></> : <p className="admin-hint">Create a card to get started.</p>}</div></div>
    <input ref={input} className="sr-only" type="file" accept=".json,application/json" aria-label="Import catalog or JSON backup" onChange={e=>{void importFile(e.target.files?.[0]);e.target.value="";}} />
    {pending && <Dialog title="Unsaved changes" onClose={()=>setPending(null)}><p className="dialog-copy">Save the card and colors before changing your selection, or discard the pending changes.</p><div className="admin-toolbar"><Button onClick={()=>setPending(null)}>Back to card</Button><Button variant="danger" onClick={()=>{perform(pending);setPending(null);}}>Discard and continue</Button></div></Dialog>}
    {action && <Dialog title={action === "reset" ? "Reset to the default catalog?" : action === "restore" ? "Reset this card?" : "Hide this card?"} onClose={()=>setAction(null)}><p className="dialog-copy">{action === "reset" ? "Your changes, custom cards, colors, and visibility settings will be removed from this browser. Export a backup first. Builds will remain saved, but any removed custom cards will no longer be available." : action === "restore" ? "This card will return to the project’s default JSON data. Builds will remain saved." : `This card will be hidden from catalogs and builders. ${usage ? `It is used in ${usage} builds: references will remain saved and will be marked as unavailable. ` : ""}You can show it again from this panel.`}</p><div className="admin-toolbar">{action === "reset" && <Button onClick={()=>downloadJson(manager.edits,"hangar-catalog-backup.json")}>Export backup</Button>}<Button onClick={()=>setAction(null)}>Cancel</Button><Button variant="danger" onClick={()=>safe(finishAction)}>{action === "hide" ? "Hide" : "Reset"}</Button></div></Dialog>}
    {incoming && <Dialog title={incoming.kind === "backup" ? "Restore catalog backup" : "Import catalog"} onClose={()=>setIncoming(null)}><p className="dialog-copy">{incoming.kind === "backup" ? `The backup will replace your local changes with ${incoming.edits.cards.length} custom cards and ${incoming.edits.hiddenIds.length} hidden cards and ${Object.keys(incoming.edits.factionColors).length} custom colors. Default data and builds will be preserved.` : `${incoming.cards.length} cards will be added or updated by ID. Other cards, visibility settings, and builds will be preserved.`}</p>{error && <p className="admin-error" role="alert">{error}</p>}<div className="admin-toolbar"><Button onClick={()=>setIncoming(null)}>Cancel</Button><Button variant="primary" onClick={()=>safe(()=>{manager.update(incoming.kind === "backup" ? incoming.edits : mergeCatalogImport(baseCards,manager.edits,incoming.cards));setIncoming(null);setNewCard(null);setRevision(r=>r+1);setNotice("Import complete. Catalogs and builders have been updated.");})}>Confirm import</Button></div></Dialog>}
  </>;
}

