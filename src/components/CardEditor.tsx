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
  function editImage(field: "alt" | "sourceUrl" | "caption", value: string) {
    change({ ...draft, images: draft.images?.map((image, index) =>
      index === 0 ? { ...image, [field]: value } : image) });
  }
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
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save."); }
  }
  async function upload(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try {
      if (!draft.source.url.startsWith("https://")) throw new Error("Enter the card’s HTTPS source URL first. It will also be used as the initial image source.");
      const image = await readCardUpload(file, draft.name, draft.source.url);
      change({ ...draft, images: [image] });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Upload failed."); }
    finally { setUploading(false); }
  }
  return <form className="admin-editor" onSubmit={submit}>
    <div className="admin-editor-heading"><div><span className="eyebrow">{isNew ? "NEW CARD" : "EDIT CARD"}</span><h2>{draft.name || "Untitled"}</h2></div><span className="badge">{draft.kind === "unit" ? "UNIT CARD" : "TACTICS CARD"}</span></div>
    <p className="admin-hint">Leave unavailable data blank. Only transcribe values and rules you can verify in the source.</p>
    <fieldset disabled={disabled || uploading}>
      <legend>General information</legend>
      <div className="admin-fields">
        <Field label="Name"><input required maxLength={200} value={draft.name} onChange={e => setText("name", e.target.value)} /></Field>
        <Field label="Card code"><input value={draft.code ?? ""} onChange={e => setText("code",e.target.value)} /></Field>
        <Field label="Card ID"><input value={draft.id} readOnly /><small>The ID stays fixed to preserve build references.</small></Field>
        <Field label="Series"><input value={draft.series ?? ""} onChange={e => setText("series",e.target.value)} /></Field>
        <Field label="Faction"><input value={draft.faction ?? ""} onChange={e => setText("faction",e.target.value)} /><small>Separate multiple factions with commas. Each faction gets its own badge.</small></Field>
        <Field label="Set"><input value={draft.set ?? ""} onChange={e => setText("set",e.target.value)} /></Field>
        {draft.kind === "tactics" && <Field label="Timing"><input value={draft.timing ?? ""} onChange={e => change({ ...draft, timing: nullable(e.target.value) })} /></Field>}
        <Field label="Description / effect" wide><textarea rows={5} value={draft.text ?? ""} onChange={e => setText("text",e.target.value)} /></Field>
        <Field label="Tags and traits (one per line)"><textarea rows={3} value={draft.traits.join("\n")} onChange={e => change({ ...draft, traits: e.target.value.split("\n") })} /></Field>
        <Field label="Data warnings (one per line)"><textarea rows={3} value={(draft.dataWarnings ?? []).join("\n")} onChange={e => change({ ...draft, dataWarnings: e.target.value.split("\n") })} /></Field>
      </div>
      <label className="admin-check"><input type="checkbox" checked={draft.isDemo ?? false} onChange={e => change({ ...draft, isDemo: e.target.checked })} />Demo version</label>
    </fieldset>
    {draft.kind === "unit" && <fieldset disabled={disabled || uploading}><legend>Stats</legend><p className="admin-hint">Use Text to preserve values such as 07 or SP. “Not available” saves null.</p><RecordFields title="Stat" rows={stats} numeric onChange={rows => { setStats(rows); changed(); }} /></fieldset>}
    <fieldset disabled={disabled || uploading}><legend>Additional metadata</legend><RecordFields title="Metadata" rows={metadata} onChange={rows => { setMetadata(rows); changed(); }} /></fieldset>
    <fieldset disabled={disabled || uploading}><legend>Weapons, attacks, and abilities</legend>
      {(draft.sections ?? []).map((section, index) => <div className="admin-section-row" key={index}>
        <div className="admin-fields"><Field label={`Section ${index + 1}: type`}><select value={section.category} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, category: e.target.value as "attack" | "ability" } : s) })}><option value="attack">Weapon / attack</option><option value="ability">Abilities</option></select></Field>
        <Field label={`Section ${index + 1}: name`}><input required value={section.name} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, name: e.target.value } : s) })} /></Field>
        <Field label={`Section ${index + 1}: text`} wide><textarea rows={3} value={section.text ?? ""} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, text: nullable(e.target.value) } : s) })} /></Field></div>
        <Button variant="ghost" onClick={() => change({ ...draft, sections: draft.sections!.filter((_,i) => i !== index) })}><Trash2 size={15} />Remove section</Button>
      </div>)}
      <Button onClick={() => change({ ...draft, sections: [...(draft.sections ?? []), { name: "", category: "ability", text: null }] })}><Plus size={15} />Add section</Button>
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>Source and verification</legend><div className="admin-fields">
      <Field label="Source title"><input required value={draft.source.title} onChange={e => source("title",e.target.value)} /></Field>
      <Field label="Source URL"><input required type={card.source.url.startsWith("/") ? "text" : "url"} value={draft.source.url} onChange={e => source("url",e.target.value)} /></Field>
      <Field label="Date checked"><input required type="date" value={draft.source.checkedAt} onChange={e => source("checkedAt",e.target.value)} /></Field>
      <Field label="Source type"><select value={draft.source.kind ?? "personal"} onChange={e => source("kind",e.target.value)}><option value="personal">Custom entry</option><option value="community-wiki">Community wiki</option><option value="official">Official source</option></select></Field>
      <Field label="Attribution"><input value={draft.source.attribution ?? ""} onChange={e => source("attribution",e.target.value || undefined)} /></Field>
      <Field label="Revision history URL"><input type="url" value={draft.source.historyUrl ?? ""} onChange={e => source("historyUrl",e.target.value || undefined)} /></Field>
    </div>
      <label className="admin-check"><input type="checkbox" checked={draft.source.verifiedAgainstOfficial ?? false} onChange={e => source("verifiedAgainstOfficial",e.target.checked)} />I have checked these data against an official source</label>
      <label className="admin-check"><input type="checkbox" checked={!!draft.source.license} onChange={e => source("license",e.target.checked ? { name: "", url: "" } : undefined)} />Specify a source license</label>
      {draft.source.license && <div className="admin-fields"><Field label="License name"><input required value={draft.source.license.name} onChange={e => source("license",{ ...draft.source.license!, name: e.target.value })} /></Field><Field label="License URL"><input required type="url" value={draft.source.license.url} onChange={e => source("license",{ ...draft.source.license!, url: e.target.value })} /></Field></div>}
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>Personal image</legend><p className="admin-hint">PNG, JPEG, or WebP up to 1.5 MB. The file stays in your browser and is included in JSON backups.</p>
      <label className="admin-upload"><ImagePlus size={18} /><span>Select image</span><input aria-label="Select image" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {!!draft.images?.length && <><CardArtwork card={draft} /><div className="admin-fields">
        <Field label="Image alternative text"><input value={draft.images[0].alt} onChange={e => editImage("alt", e.target.value)} /></Field>
        <Field label="Image source"><input required type={draft.images[0].category === "local-card-scan" ? "text" : "url"} value={draft.images[0].sourceUrl} onChange={e => editImage("sourceUrl", e.target.value)} /></Field>
        <Field label="Image caption" wide><input value={draft.images[0].caption} onChange={e => editImage("caption", e.target.value)} /></Field>
      </div><Button onClick={() => change({ ...draft, images: [] })}><Trash2 size={15} />Remove image</Button></>}
    </fieldset>
    {error && <div className="admin-error" role="alert">{error}</div>}
    <div className="admin-savebar"><span>{uploading ? "Uploading image…" : dirty ? "Unsaved changes" : "No pending changes"}</span><div><Button onClick={onCancel} disabled={disabled || uploading || !dirty}>Discard changes</Button><Button type="submit" variant="primary" disabled={disabled || uploading || !dirty}><Save size={16} />Save card</Button></div></div>
  </form>;
}

// Trim list rows only on submit, so Enter never disappears while typing.
export function normalizeEditorCard(card: Card): Card {
  return { ...card, name: card.name.trim(), traits: lines(card.traits.join("\n")), dataWarnings: lines((card.dataWarnings ?? []).join("\n")) };
}
