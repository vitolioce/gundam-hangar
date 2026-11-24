import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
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
  useLocale();
  return <label className={`admin-field${wide ? " admin-field-wide" : ""}`}><span>{localize(label)}</span>{children}</label>;
}

export default function CardEditor({ card, isNew, disabled, onSave, onCancel, onDirty }: {
  card: Card; isNew: boolean; disabled: boolean; onSave: (card: Card) => void; onCancel: () => void; onDirty: (dirty: boolean) => void;
}) {
  useLocale();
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
    <div className="admin-editor-heading"><div><span className="eyebrow">{localize(isNew ? "NEW CARD" : "EDIT CARD")}</span><h2>{(draft.name || localize("Untitled"))}</h2></div><span className="badge">{localize(draft.kind === "unit" ? "UNIT CARD" : "TACTICS CARD")}</span></div>
    <p className="admin-hint">{t("cardeditor.leave.unavailable.data.blank.only.transcribe.values.and.rules")}</p>
    <fieldset disabled={disabled || uploading}>
      <legend>{t("cardeditor.general.information")}</legend>
      <div className="admin-fields">
        <Field label={t("cardeditor.name")}><input required maxLength={200} value={draft.name} onChange={e => setText("name", e.target.value)} /></Field>
        <Field label={t("cardeditor.card.code")}><input value={draft.code ?? ""} onChange={e => setText("code",e.target.value)} /></Field>
        <Field label={t("cardeditor.card.id")}><input value={draft.id} readOnly /><small>{t("cardeditor.the.id.stays.fixed.to.preserve.build.references")}</small></Field>
        <Field label={t("cardeditor.series")}><input value={draft.series ?? ""} onChange={e => setText("series",e.target.value)} /></Field>
        <Field label={t("cardeditor.faction")}><input value={draft.faction ?? ""} onChange={e => setText("faction",e.target.value)} /><small>{t("cardeditor.separate.multiple.factions.with.commas.each.faction.gets.its")}</small></Field>
        <Field label={t("cardeditor.set")}><input value={draft.set ?? ""} onChange={e => setText("set",e.target.value)} /></Field>
        {draft.kind === "tactics" && <Field label={t("cardeditor.timing")}><input value={draft.timing ?? ""} onChange={e => change({ ...draft, timing: nullable(e.target.value) })} /></Field>}
        <Field label={t("cardeditor.description.effect")} wide><textarea rows={5} value={draft.text ?? ""} onChange={e => setText("text",e.target.value)} /></Field>
        <Field label={t("cardeditor.tags.and.traits.one.per.line")}><textarea rows={3} value={draft.traits.join("\n")} onChange={e => change({ ...draft, traits: e.target.value.split("\n") })} /></Field>
        <Field label={t("cardeditor.data.warnings.one.per.line")}><textarea rows={3} value={(draft.dataWarnings ?? []).join("\n")} onChange={e => change({ ...draft, dataWarnings: e.target.value.split("\n") })} /></Field>
      </div>
      <label className="admin-check"><input type="checkbox" checked={draft.isDemo ?? false} onChange={e => change({ ...draft, isDemo: e.target.checked })} />{t("cardeditor.demo.version")}</label>
    </fieldset>
    {draft.kind === "unit" && <fieldset disabled={disabled || uploading}><legend>{t("cardeditor.stats")}</legend><p className="admin-hint">{t("cardeditor.use.text.to.preserve.values.such.as.07.or")}</p><RecordFields title={t("cardeditor.stat")} rows={stats} numeric onChange={rows => { setStats(rows); changed(); }} /></fieldset>}
    <fieldset disabled={disabled || uploading}><legend>{t("cardeditor.additional.metadata")}</legend><RecordFields title={t("cardeditor.metadata")} rows={metadata} onChange={rows => { setMetadata(rows); changed(); }} /></fieldset>
    <fieldset disabled={disabled || uploading}><legend>{t("cardeditor.weapons.attacks.and.abilities")}</legend>
      {(draft.sections ?? []).map((section, index) => <div className="admin-section-row" key={index}>
        <div className="admin-fields"><Field label={t("cardeditor.section.p0.type", { p0: index + 1 })}><select value={section.category} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, category: e.target.value as "attack" | "ability" } : s) })}><option value="attack">{t("cardeditor.weapon.attack")}</option><option value="ability">{t("cardeditor.abilities")}</option></select></Field>
        <Field label={t("cardeditor.section.p0.name", { p0: index + 1 })}><input required value={section.name} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, name: e.target.value } : s) })} /></Field>
        <Field label={t("cardeditor.section.p0.text", { p0: index + 1 })} wide><textarea rows={3} value={section.text ?? ""} onChange={e => change({ ...draft, sections: draft.sections!.map((s,i) => i === index ? { ...s, text: nullable(e.target.value) } : s) })} /></Field></div>
        <Button variant="ghost" onClick={() => change({ ...draft, sections: draft.sections!.filter((_,i) => i !== index) })}><Trash2 size={15} />{t("cardeditor.remove.section")}</Button>
      </div>)}
      <Button onClick={() => change({ ...draft, sections: [...(draft.sections ?? []), { name: "", category: "ability", text: null }] })}><Plus size={15} />{t("cardeditor.add.section")}</Button>
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>{t("cardeditor.source.and.verification")}</legend><div className="admin-fields">
      <Field label={t("cardeditor.source.title")}><input required value={draft.source.title} onChange={e => source("title",e.target.value)} /></Field>
      <Field label={t("cardeditor.source.url")}><input required type={card.source.url.startsWith("/") ? "text" : "url"} value={draft.source.url} onChange={e => source("url",e.target.value)} /></Field>
      <Field label={t("cardeditor.date.checked")}><input required type="date" value={draft.source.checkedAt} onChange={e => source("checkedAt",e.target.value)} /></Field>
      <Field label={t("cardeditor.source.type")}><select value={draft.source.kind ?? "personal"} onChange={e => source("kind",e.target.value)}><option value="personal">{t("cardeditor.custom.entry")}</option><option value="community-wiki">{t("cardeditor.community.wiki")}</option><option value="official">{t("cardeditor.official.source")}</option></select></Field>
      <Field label={t("cardeditor.attribution")}><input value={draft.source.attribution ?? ""} onChange={e => source("attribution",e.target.value || undefined)} /></Field>
      <Field label={t("cardeditor.revision.history.url")}><input type="url" value={draft.source.historyUrl ?? ""} onChange={e => source("historyUrl",e.target.value || undefined)} /></Field>
    </div>
      <label className="admin-check"><input type="checkbox" checked={draft.source.verifiedAgainstOfficial ?? false} onChange={e => source("verifiedAgainstOfficial",e.target.checked)} />{t("cardeditor.i.have.checked.these.data.against.an.official.source")}</label>
      <label className="admin-check"><input type="checkbox" checked={!!draft.source.license} onChange={e => source("license",e.target.checked ? { name: "", url: "" } : undefined)} />{t("cardeditor.specify.a.source.license")}</label>
      {draft.source.license && <div className="admin-fields"><Field label={t("cardeditor.license.name")}><input required value={draft.source.license.name} onChange={e => source("license",{ ...draft.source.license!, name: e.target.value })} /></Field><Field label={t("cardeditor.license.url")}><input required type="url" value={draft.source.license.url} onChange={e => source("license",{ ...draft.source.license!, url: e.target.value })} /></Field></div>}
    </fieldset>
    <fieldset disabled={disabled || uploading}><legend>{t("cardeditor.personal.image")}</legend><p className="admin-hint">{t("cardeditor.png.jpeg.or.webp.up.to.1.5.mb")}</p>
      <label className="admin-upload"><ImagePlus size={18} /><span>{t("cardeditor.select.image")}</span><input aria-label={t("cardeditor.select.image")} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {!!draft.images?.length && <><CardArtwork card={draft} /><div className="admin-fields">
        <Field label={t("cardeditor.image.alternative.text")}><input value={draft.images[0].alt} onChange={e => editImage("alt", e.target.value)} /></Field>
        <Field label={t("cardartwork.image.source")}><input required type={draft.images[0].category === "local-card-scan" ? "text" : "url"} value={draft.images[0].sourceUrl} onChange={e => editImage("sourceUrl", e.target.value)} /></Field>
        <Field label={t("cardeditor.image.caption")} wide><input value={draft.images[0].caption} onChange={e => editImage("caption", e.target.value)} /></Field>
      </div><Button onClick={() => change({ ...draft, images: [] })}><Trash2 size={15} />{t("cardeditor.remove.image")}</Button></>}
    </fieldset>
    {error && <div className="admin-error" role="alert">{localizeNotice(error)}</div>}
    <div className="admin-savebar"><span>{localize(uploading ? "Uploading image…" : dirty ? "Unsaved changes" : "No pending changes")}</span><div><Button onClick={onCancel} disabled={disabled || uploading || !dirty}>{t("cardeditor.discard.changes")}</Button><Button type="submit" variant="primary" disabled={disabled || uploading || !dirty}><Save size={16} />{t("cardeditor.save.card")}</Button></div></div>
  </form>;
}

// Trim list rows only on submit, so Enter never disappears while typing.
export function normalizeEditorCard(card: Card): Card {
  return { ...card, name: card.name.trim(), traits: lines(card.traits.join("\n")), dataWarnings: lines((card.dataWarnings ?? []).join("\n")) };
}
