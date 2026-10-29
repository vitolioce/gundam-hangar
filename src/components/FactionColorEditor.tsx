import { useEffect, useState, type SubmitEvent } from "react";
import { RotateCcw, Save } from "lucide-react";
import { factionColor, factionKey, listFactions, readableBadgeText, type FactionColors } from "../domain/factions";
import type { Card } from "../domain/schemas";
import { Button } from "./ui";

const sortedColors = (colors: FactionColors) => JSON.stringify(Object.entries(colors).sort(([a],[b]) => a.localeCompare(b)));

export default function FactionColorEditor({ cards, saved, disabled, onSave, onDirty }: {
  cards: Card[]; saved: FactionColors; disabled: boolean; onSave: (colors: FactionColors) => void; onDirty: (dirty: boolean) => void;
}) {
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
    catch (cause) { setError(cause instanceof Error ? cause.message : "Impossibile salvare i colori."); }
  }
  return <form className="faction-color-editor" onSubmit={submit}>
    <p className="admin-hint">Scegli un colore per ogni fazione. La scelta si applica a tutti i badge nei cataloghi, nei dettagli e nei builder. Sono incluse anche le fazioni delle carte nascoste.</p>
    <fieldset disabled={disabled}>
      <legend className="sr-only">Associazioni colore-fazione</legend>
      <div className="faction-color-grid">{names.map(name => {
        const key = factionKey(name);
        const value = draft[key] ?? factionColor(name);
        const preview = /^#[0-9a-fA-F]{6}$/.test(value) ? value : factionColor(name,saved);
        return <div className="faction-color-row" key={key}>
          <span className="card-faction" style={{ backgroundColor: preview, color: readableBadgeText(preview), borderColor: preview }}>{name}</span>
          <label><span className="sr-only">Colore di {name}</span><input type="color" value={preview} onChange={e => change(name,e.target.value)} /></label>
          <label><span className="sr-only">Codice colore di {name}</span><input type="text" value={value} required pattern="#[0-9a-fA-F]{6}" maxLength={7} spellCheck={false} onChange={e => change(name,e.target.value)} /></label>
          <Button variant="ghost" aria-label={`Ripristina colore di ${name}`} title="Usa il colore predefinito" disabled={!Object.hasOwn(draft,key)} onClick={() => { setDraft(current => Object.fromEntries(Object.entries(current).filter(([k]) => k !== key))); setError(""); }}><RotateCcw size={16}/></Button>
        </div>;
      })}</div>
      {!names.length && <p className="admin-hint">Le fazioni compariranno qui quando saranno inserite nelle schede.</p>}
    </fieldset>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-toolbar faction-color-actions"><span className="admin-hint">{dirty ? "Colori non salvati" : "Nessuna modifica ai colori in sospeso"}</span><Button disabled={disabled || !dirty} onClick={() => { setDraft({ ...saved }); setError(""); }}>Annulla colori</Button><Button disabled={disabled || !Object.keys(draft).length} onClick={() => { setDraft({}); setError(""); }}><RotateCcw size={15}/>Ripristina colori predefiniti</Button><Button type="submit" variant="primary" disabled={disabled || !dirty}><Save size={16}/>Salva colori</Button></div>
  </form>;
}
