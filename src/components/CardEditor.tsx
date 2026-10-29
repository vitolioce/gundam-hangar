import { useState, type SubmitEvent, type ReactNode } from "react";
import { Plus, Save, Trash2, ImagePlus } from "lucide-react";
import { cardSchema, type Card } from "../domain/schemas";
import { readCardUpload } from "../lib/card-upload";
import { Button } from "./ui";
import { RecordFields, recordRows, rowsRecord } from "./AdminFields";
import { CardArtwork } from "./CardArtwork";

const nullable = (value: string) => value.trim() ? value : null;
const lines = (value: string) => value.split("\n").map(line => line.trim()).filter(Boolean);
function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`admin-field${wide ? " admin-field-wide" : ""}`}><span>{label}</span>{children}</label>;
}

export default function CardEditor({ card, isNew, disabled, onSave, onCancel, onDirty }: {
  card: Card; isNew: boolean; disabled: boolean; onSave: (card: Card) => void; onCancel: () => void; onDirty: (dirty: boolean) => void;
}) {
  const [draft, setDraft] = useState<Card>(() => structuredClone(card));
  const [stats, setStats] = useState(() => recordRows(card.kind === "unit" ? card.stats : {}));
  const [metadata, setMetadata] = useState(() => recordRows(card.metadata ?? {}));
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(isNew);
  function changed() { setDirty(true); onDirty(true); setError(""); }
  function change(next: Card) { setDraft(next); changed(); }
  function setText(key: "name" | "code" | "series" | "faction" | "set" | "text", value: string) {
    change({ ...draft, [key]: key === "name" ? value : nullable(value) });
  }
  function source(key: keyof Card["source"], value: unknown) { change({ ...draft, source: { ...draft.source, [key]: value } }); }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const next = { ...draft, metadata: rowsRecord(metadata), ...(draft.kind === "unit" ? { stats: rowsRecord(stats) } : {}) };
      const result = cardSchema.safeParse(next);
      if (!result.success) {
        setError(result.error.issues.map(issue => `${issue.path.join(" → ")}: ${issue.message}`).join("\n"));
        return;
      }
      onSave(result.data); setDirty(false); onDirty(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Salvataggio non riuscito."); }
  }
  async function upload(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try {
      if (!draft.source.url.startsWith("https://")) throw new Error("Compila prima l’URL HTTPS della fonte della scheda, usato anche come riferimento iniziale per l’immagine.");
      const image = await readCardUpload(file, draft.name, draft.source.url);
      change({ ...draft, images: [image] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Caricamento non riuscito."); }
    finally { setUploading(false); }
  }
  return <form className="admin-editor" onSubmit={submit}>
    <div className="admin-editor-heading"><div><span className="eyebrow">{isNew ? "NUOVA SCHEDA" : "MODIFICA SCHEDA"}</span><h2>{draft.name || "Senza nome"}</h2></div><span className="badge">{draft.kind === "unit" ? "UNIT CARD" : "TACTICS CARD"}</span></div>
    <p className="admin-hint">Lascia vuoti i dati non disponibili. Trascrivi soltanto valori e regole che puoi verificare nella fonte.</p>
    <fieldset disabled={disabled || uploading}>
      <legend>Dati generali</legend>
      <div className="admin-fields">
        <Field label="Nome"><input required maxLength={200} value={draft.name} onChange={e => setText("name", e.target.value)} /></Field>
        <Field label="Codice carta"><input value={draft.code ?? ""} onChange={e => setText("code",e.target.value)} /></Field>
        <Field label="ID carta"><input value={draft.id} readOnly /><small>L’ID resta fisso per conservare i riferimenti delle build.</small></Field>
        <Field label="Serie"><input value={draft.series ?? ""} onChange={e => setText("series",e.target.value)} /></Field>
        <Field label="Fazione"><input value={draft.faction ?? ""} onChange={e => setText("faction",e.target.value)} /><small>Separa più fazioni con una virgola. Ogni fazione avrà il proprio badge.</small></Field>
        <Field label="Set"><input value={draft.set ?? ""} onChange={e => setText("set",e.target.value)} /></Field>
        {draft.kind === "tactics" && <Field label="Timing"><input value={draft.timing ?? ""} onChange={e => change({ ...draft, timing: nullable(e.target.value) })} /></Field>}
        <Field label="Descrizione / effetto" wide><textarea rows={5} value={draft.text ?? ""} onChange={e => setText("text",e.target.value)} /></Field>
        <Field label="Tag e tratti (uno per riga)"><textarea rows={3} value={draft.traits.join("\n")} onChange={e => change({ ...draft, traits: e.target.value.split("\n") })} /></Field>
        <Field label="Avvisi sui dati (uno per riga)"><textarea rows={3} value={(draft.dataWarnings ?? []).join("\n")} onChange={e => change({ ...draft, dataWarnings: e.target.value.split("\n") })} /></Field>
      </div>
      <label className="admin-check"><input type="checkbox" checked={draft.isDemo ?? false} onChange={e => change({ ...draft, isDemo: e.target.checked })} />Versione Demo</label>
    </fieldset>
    {draft.kind === "unit" && <fieldset disabled={disabled || uploading}><legend>Statistiche</legend><p className="admin-hint">Usa Testo per mantenere valori come 07 o SP. «Non disponibile» salva null.</p><RecordFields title="Statistica" rows={stats} numeric onChange={rows => { setStats(rows); changed(); }} /></fieldset>}
    <fieldset disabled={disabled || uploading}><legend>Metadati aggiuntivi</legend><RecordFields title="Metadato" rows={metadata} onChange={rows => { setMetadata(rows); changed(); }} /></fieldset>
    <fieldset disabled={disabled || uploading}><legend>Armi, attacchi e abilità</legend>
      {(draft.sections ?? []).map((section, index) => <div className="admin-section-row" key={index}>
        <div className="admin-fields"><Field label={`Sezione ${index + 1}: tipo`}><select value={section.category} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, category: e.target.value as "attack" | "ability" } : s) })}><option value="attack">Arma / attacco</option><option value="ability">Abilità</option></select></Field>
        <Field label={`Sezione ${index + 1}: nome`}><input required value={section.name} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, name: e.target.value } : s) })} /></Field>
        <Field label={`Sezione ${index + 1}: testo`} wide><textarea rows={3} value={section.text ?? ""} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, text: nullable(e.target.value) } : s) })} /></Field></div>
        <Button variant="ghost" onClick={() => change({ ...draft, sections: draft.sections!.filter((_,i) => i !== index) })}><Trash2 size={15} />Rimuovi sezione</Button>
      </div>)}
      <Button onClick={() => change({ ...draft, sections: [...(draft.sections ?? []), { name: "", category: "ability", text: null }] })}><Plus size={15} />Aggiungi sezione</Button>
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>Fonte e verifica</legend><div className="admin-fields">
      <Field label="Titolo della fonte"><input required value={draft.source.title} onChange={e => source("title",e.target.value)} /></Field>
      <Field label="URL della fonte (HTTPS)"><input required type="url" value={draft.source.url} onChange={e => source("url",e.target.value)} /></Field>
      <Field label="Data di consultazione"><input required type="date" value={draft.source.checkedAt} onChange={e => source("checkedAt",e.target.value)} /></Field>
      <Field label="Tipo di fonte"><select value={draft.source.kind ?? "personal"} onChange={e => source("kind",e.target.value)}><option value="personal">Inserimento personale</option><option value="community-wiki">Wiki della community</option><option value="official">Fonte ufficiale</option></select></Field>
      <Field label="Attribuzione"><input value={draft.source.attribution ?? ""} onChange={e => source("attribution",e.target.value || undefined)} /></Field>
      <Field label="URL cronologia"><input type="url" value={draft.source.historyUrl ?? ""} onChange={e => source("historyUrl",e.target.value || undefined)} /></Field>
    </div>
      <label className="admin-check"><input type="checkbox" checked={draft.source.verifiedAgainstOfficial ?? false} onChange={e => source("verifiedAgainstOfficial",e.target.checked)} />Ho confrontato i dati con una fonte ufficiale</label>
      <label className="admin-check"><input type="checkbox" checked={!!draft.source.license} onChange={e => source("license",e.target.checked ? { name: "", url: "" } : undefined)} />Specifica una licenza della fonte</label>
      {draft.source.license && <div className="admin-fields"><Field label="Nome della licenza"><input required value={draft.source.license.name} onChange={e => source("license",{ ...draft.source.license!, name: e.target.value })} /></Field><Field label="URL della licenza"><input required type="url" value={draft.source.license.url} onChange={e => source("license",{ ...draft.source.license!, url: e.target.value })} /></Field></div>}
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>Immagine personale</legend><p className="admin-hint">PNG, JPEG o WebP fino a 1,5 MB. Il file resta nel browser ed è incluso nei backup JSON.</p>
      <label className="admin-upload"><ImagePlus size={18} /><span>Seleziona immagine</span><input aria-label="Seleziona immagine" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {!!draft.images?.length && <><CardArtwork card={draft} /><div className="admin-fields"><Field label="Testo alternativo immagine"><input value={draft.images[0].alt} onChange={e => change({ ...draft, images: [{ ...draft.images![0], alt: e.target.value }] })} /></Field><Field label="Fonte dell’immagine (HTTPS)"><input required type="url" value={draft.images[0].sourceUrl} onChange={e => change({ ...draft, images: [{ ...draft.images![0], sourceUrl: e.target.value }] })} /></Field><Field label="Didascalia immagine" wide><input value={draft.images[0].caption} onChange={e => change({ ...draft, images: [{ ...draft.images![0], caption: e.target.value }] })} /></Field></div><Button onClick={() => change({ ...draft, images: [] })}><Trash2 size={15} />Rimuovi immagine</Button></>}
    </fieldset>
    {error && <div className="admin-error" role="alert">{error}</div>}
    <div className="admin-savebar"><span>{uploading ? "Caricamento immagine…" : dirty ? "Modifiche non salvate" : "Nessuna modifica in sospeso"}</span><div><Button onClick={onCancel} disabled={disabled || uploading || !dirty}>Annulla modifiche</Button><Button type="submit" variant="primary" disabled={disabled || uploading || !dirty}><Save size={16} />Salva scheda</Button></div></div>
  </form>;
}

// Trim list rows only on submit, so Enter never disappears while typing.
export function normalizeEditorCard(card: Card): Card {
  return { ...card, name: card.name.trim(), traits: lines(card.traits.join("\n")), dataWarnings: lines((card.dataWarnings ?? []).join("\n")) };
}
