import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useEffect, useState, type SubmitEvent } from "react";
import { RotateCcw, Save } from "lucide-react";
import { factionColor, factionKey, listFactions, readableBadgeText, type FactionColors } from "../domain/factions";
import type { Card } from "../domain/schemas";
import { Button } from "./ui";

const sortedColors = (colors: FactionColors) => JSON.stringify(Object.entries(colors).sort(([a],[b]) => a.localeCompare(b)));

export default function FactionColorEditor({ cards, saved, disabled, onSave, onDirty }: {
  cards: Card[]; saved: FactionColors; disabled: boolean; onSave: (colors: FactionColors) => void; onDirty: (dirty: boolean) => void;
}) {
  useLocale();
  const [draft, setDraft] = useState<FactionColors>(() => ({ ...saved }));
  const [error, setError] = useState("");
  const names = listFactions(cards, { ...saved, ...draft });
  const dirty = sortedColors(draft) !== sortedColors(saved);
  useEffect(() => onDirty(dirty), [dirty,onDirty]);
  function change(name: string, value: string) {
    setDraft(current => ({ ...current, [factionKey(name)]: value })); setError("");
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    try { onSave(draft); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save colors."); }
  }
  return <form className="faction-color-editor" onSubmit={submit}>
    <p className="admin-hint">{t("factioncoloreditor.choose.a.color.for.each.faction.it.applies.to")}</p>
    <fieldset disabled={disabled}>
      <legend className="sr-only">{t("factioncoloreditor.faction.color.assignments")}</legend>
      <div className="faction-color-grid">{names.map(name => {
        const key = factionKey(name);
        const value = draft[key] ?? factionColor(name);
        const preview = /^#[0-9a-fA-F]{6}$/.test(value) ? value : factionColor(name,saved);
        return <div className="faction-color-row" key={key}>
          <span className="card-faction" style={{ backgroundColor: preview, color: readableBadgeText(preview), borderColor: preview }}>{name}</span>
          <label><span className="sr-only">{t("factioncoloreditor.color.for")} {name}</span><input type="color" value={preview} onChange={e => change(name,e.target.value)} /></label>
          <label><span className="sr-only">{t("factioncoloreditor.color.code.for")} {name}</span><input type="text" value={value} required pattern="#[0-9a-fA-F]{6}" maxLength={7} spellCheck={false} onChange={e => change(name,e.target.value)} /></label>
          <Button variant="ghost" aria-label={t("factioncoloreditor.reset.color.for.p0", { p0: name })} title={t("factioncoloreditor.use.the.default.color")} disabled={!Object.hasOwn(draft,key)} onClick={() => { setDraft(current => Object.fromEntries(Object.entries(current).filter(([k]) => k !== key))); setError(""); }}><RotateCcw size={16}/></Button>
        </div>;
      })}</div>
      {!names.length && <p className="admin-hint">{t("factioncoloreditor.factions.will.appear.here.when.they.are.added.to")}</p>}
    </fieldset>
    {error && <p className="admin-error" role="alert">{localizeNotice(error)}</p>}
    <div className="admin-toolbar faction-color-actions"><span className="admin-hint">{localize(dirty ? "Unsaved colors" : "No pending color changes")}</span><Button disabled={disabled || !dirty} onClick={() => { setDraft({ ...saved }); setError(""); }}>{t("factioncoloreditor.discard.color.changes")}</Button><Button disabled={disabled || !Object.keys(draft).length} onClick={() => { setDraft({}); setError(""); }}><RotateCcw size={15}/>{t("factioncoloreditor.reset.default.colors")}</Button><Button type="submit" variant="primary" disabled={disabled || !dirty}><Save size={16}/>{t("factioncoloreditor.save.colors")}</Button></div>
  </form>;
}
