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
  const filtered = manager.allCards.filter(c => (!kind || c.kind === kind) && `${c.name} ${c.code ?? ""} ${c.id}`.toLocaleLowerCase("it").includes(query.toLocaleLowerCase("it"))).sort((a,b) => a.name.localeCompare(b.name,"it"));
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
    try { action(); setError(""); } catch (cause) { setError(cause instanceof Error ? cause.message : "Operazione non riuscita."); }
  }
  function save(card: Card) {
    manager.update(saveCardEdit(baseCards, manager.edits, normalizeEditorCard(card)));
    setSelectedId(card.id); setNewCard(null); setDirty(false); setRevision(r=>r+1);
    setNotice("Scheda salvata. Cataloghi e builder sono aggiornati."); setError("");
  }
  async function importFile(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (file.size > MAX_CATALOG_BYTES) throw new Error("File troppo grande: massimo 20 MB.");
      const parsed = parseEditorFile(await file.text());
      const candidate = parsed.kind === "backup" ? parsed.edits : mergeCatalogImport(baseCards, manager.edits, parsed.cards);
      editableCatalog(baseCards, candidate);
      setIncoming(parsed);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "File non leggibile."); }
  }
  function finishAction() {
    if (action === "reset") { manager.reset(); setNewCard(null); setDirty(false); setRevision(r=>r+1); setNotice("Catalogo iniziale ripristinato."); }
    else if (selected && action === "restore") { manager.update(restoreCardEdit(manager.edits, selected.id)); setDirty(false); setRevision(r=>r+1); setNotice("Dati iniziali della scheda ripristinati."); }
    else if (selected && action === "hide") { manager.update(setCardHidden(manager.edits, selected.id, true)); setNotice("Carta nascosta nei cataloghi. Puoi renderla di nuovo visibile da qui."); }
    setAction(null);
  }
  return <>
    <SectionHeading eyebrow="GESTIONE DATI / LOCALE" title="AMMINISTRAZIONE"><span className="badge"><SlidersHorizontal size={14} />EDITOR CATALOGO</span></SectionHeading>
    <p className="page-intro">Modifica le schede di Unit Cards e Tactics Cards. Le modifiche restano in questo browser e si applicano subito ai builder.</p>
    <div className="admin-notice"><strong>Aggiorna il sito pubblico</strong><p>Salva schede e colori, poi esporta l’aggiornamento del sito. Il file contiene il catalogo visibile completo e i colori, senza squadre o deck personali. Applicalo al progetto locale prima di pubblicare la nuova versione.</p><Button disabled={disabled || hasUnsaved} onClick={() => safe(() => downloadJson(makeSiteUpdate(baseCards,manager.edits),"hangar-aggiornamento-sito.json"))}><Download size={16}/>Esporta aggiornamento sito</Button></div>
    <div className="admin-overview"><div><strong>{manager.cards.filter(c=>c.kind === "unit").length}<small>Unità visibili</small></strong><strong>{manager.cards.filter(c=>c.kind === "tactics").length}<small>Tattiche visibili</small></strong><strong>{manager.edits.cards.length}<small>Schede personali</small></strong><strong>{manager.edits.hiddenIds.length}<small>Nascoste</small></strong></div><p>Salva ogni scheda con «Salva scheda». Esporta un backup per conservarne una copia fuori dal browser. I file JSON del progetto non vengono riscritti dal pannello.</p></div>
    <div className="admin-toolbar"><Button variant="primary" disabled={disabled} onClick={() => choose({ type:"new", kind:"unit" })}><Plus size={16} />Nuova unità</Button><Button disabled={disabled} onClick={() => choose({ type:"new", kind:"tactics" })}><Plus size={16} />Nuova tattica</Button><Button disabled={disabled || hasUnsaved} onClick={() => input.current?.click()}><Upload size={16} />Importa JSON</Button><Button disabled={!manager.ready} onClick={() => downloadJson(manager.edits, "hangar-catalogo-backup.json")}><Download size={16} />Esporta backup</Button><Button disabled={!manager.ready} onClick={() => downloadJson(exportCatalog(manager.cards),"hangar-catalogo.json")}><Download size={16} />Esporta catalogo</Button></div>
    <details className="admin-tools"><summary>Esportazioni separate e ripristino</summary><div className="admin-toolbar"><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "unit")),"units.json")}>Esporta Unit Cards</Button><Button onClick={() => downloadJson(exportCatalog(manager.cards.filter(c=>c.kind === "tactics")),"tactics.json")}>Esporta Tactics Cards</Button><Button disabled={!manager.ready || hasUnsaved} variant="ghost" onClick={() => setAction("reset")}><RotateCcw size={15} />Ripristina catalogo iniziale</Button></div><p>Il backup contiene le modifiche, le carte nascoste e i colori delle fazioni. L’esportazione del catalogo contiene tutte le carte visibili, incluse quelle iniziali.</p></details>
    <details className="admin-tools faction-colors-panel"><summary><Palette size={17}/>Colori delle fazioni</summary><FactionColorEditor key={`${colorsRevision}-${JSON.stringify(manager.edits.factionColors)}`} cards={manager.allCards} saved={manager.edits.factionColors} disabled={disabled} onDirty={setColorsDirty} onSave={colors => { manager.update(saveFactionColors(manager.edits,colors)); setColorsDirty(false); setNotice("Colori salvati. Tutti i badge delle fazioni sono aggiornati."); setError(""); }} /></details>
    {manager.error && <div className="admin-error" role="alert"><p>{manager.error}</p>{manager.blocked && <div className="admin-toolbar"><Button onClick={manager.recoverRaw}>Esporta salvataggio originale</Button><Button onClick={() => setAction("reset")}>Ripristina catalogo iniziale</Button></div>}</div>}
    {notice && <p className="admin-notice" role="status">{notice}</p>}{error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-layout"><aside className="admin-list-panel" aria-label="Schede da modificare"><label className="search-field"><Search size={17}/><span className="sr-only">Cerca scheda da modificare</span><input placeholder="Cerca nome, codice o ID…" value={query} onChange={e=>setQuery(e.target.value)} /></label><label className="admin-field"><span className="sr-only">Tipo di scheda da modificare</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="">Unità e tattiche</option><option value="unit">Unit Cards</option><option value="tactics">Tactics Cards</option></select></label><p className="admin-hint">{filtered.length} schede · incluse le nascoste</p><div className="admin-card-list">{filtered.map(c=><button key={c.id} type="button" className={`admin-card-row${selected?.id === c.id ? " selected" : ""}`} aria-pressed={selected?.id === c.id} onClick={()=>choose({type:"select",id:c.id})}><span>{c.name}</span><small>{c.kind === "unit" ? "UNIT" : "TACTICS"}{changedIds.has(c.id) ? " · MODIFICATA" : ""}{manager.edits.hiddenIds.includes(c.id) ? " · NASCOSTA" : ""}</small></button>)}{!filtered.length && <p className="admin-hint">Nessuna scheda corrispondente.</p>}</div></aside>
    <div className="admin-editor-panel">{selected ? <><div className="admin-card-actions"><span className="admin-hint">{usage ? `Presente in ${usage} build salvate.` : "Non presente nelle build salvate."}{hidden ? " Nascosta nei cataloghi." : ""}</span><div>{!newCard && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={() => hidden ? safe(()=>manager.update(setCardHidden(manager.edits,selected.id,false))) : setAction("hide")}>{hidden ? <Eye size={16}/> : <EyeOff size={16}/>} {hidden ? "Rendi visibile" : "Nascondi carta"}</Button>}{original && changedIds.has(selected.id) && <Button disabled={disabled || hasUnsaved} variant="ghost" onClick={()=>setAction("restore")}><RotateCcw size={16}/>Ripristina scheda</Button>}</div></div><CardEditor key={`${selected.id}-${revision}`} card={selected} isNew={!!newCard} disabled={disabled} onSave={save} onDirty={setDirty} onCancel={()=>{setDirty(false);setNewCard(null);setRevision(r=>r+1);}} /></> : <p className="admin-hint">Crea una scheda per iniziare.</p>}</div></div>
    <input ref={input} className="sr-only" type="file" accept=".json,application/json" aria-label="Importa catalogo o backup JSON" onChange={e=>{void importFile(e.target.files?.[0]);e.target.value="";}} />
    {pending && <Dialog title="Modifiche non salvate" onClose={()=>setPending(null)}><p className="dialog-copy">Salva la scheda e i colori prima di cambiare selezione, oppure scarta le modifiche in sospeso.</p><div className="admin-toolbar"><Button onClick={()=>setPending(null)}>Torna alla scheda</Button><Button variant="danger" onClick={()=>{perform(pending);setPending(null);}}>Scarta e continua</Button></div></Dialog>}
    {action && <Dialog title={action === "reset" ? "Ripristinare il catalogo iniziale?" : action === "restore" ? "Ripristinare questa scheda?" : "Nascondere questa carta?"} onClose={()=>setAction(null)}><p className="dialog-copy">{action === "reset" ? "Le modifiche, le carte personali, i colori personalizzati e le impostazioni di visibilità verranno rimossi da questo browser. Esporta prima un backup. Le build rimangono salvate, ma le carte personali rimosse non saranno più disponibili." : action === "restore" ? "La scheda tornerà ai dati JSON iniziali del progetto. Le build rimangono salvate." : `La carta verrà esclusa dai cataloghi e dai builder. ${usage ? `È usata in ${usage} build: i riferimenti rimarranno salvati e saranno segnalati come non disponibili. ` : ""}Puoi renderla di nuovo visibile dal pannello.`}</p><div className="admin-toolbar">{action === "reset" && <Button onClick={()=>downloadJson(manager.edits,"hangar-catalogo-backup.json")}>Esporta backup</Button>}<Button onClick={()=>setAction(null)}>Annulla</Button><Button variant="danger" onClick={()=>safe(finishAction)}>{action === "hide" ? "Nascondi" : "Ripristina"}</Button></div></Dialog>}
    {incoming && <Dialog title={incoming.kind === "backup" ? "Ripristina backup del catalogo" : "Importa catalogo"} onClose={()=>setIncoming(null)}><p className="dialog-copy">{incoming.kind === "backup" ? `Il backup sostituirà le modifiche locali con ${incoming.edits.cards.length} schede personali e ${incoming.edits.hiddenIds.length} carte nascoste e ${Object.keys(incoming.edits.factionColors).length} colori personalizzati. I dati iniziali e le build restano conservati.` : `${incoming.cards.length} schede verranno aggiunte o aggiornate usando il loro ID. Le altre carte, la visibilità e le build rimangono conservate.`}</p>{error && <p className="admin-error" role="alert">{error}</p>}<div className="admin-toolbar"><Button onClick={()=>setIncoming(null)}>Annulla</Button><Button variant="primary" onClick={()=>safe(()=>{manager.update(incoming.kind === "backup" ? incoming.edits : mergeCatalogImport(baseCards,manager.edits,incoming.cards));setIncoming(null);setNewCard(null);setRevision(r=>r+1);setNotice("Importazione completata. Cataloghi e builder aggiornati.");})}>Conferma importazione</Button></div></Dialog>}
  </>;
}

