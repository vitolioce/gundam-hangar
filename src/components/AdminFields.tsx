import { Plus, Trash2 } from "lucide-react";
import { Button } from "./ui";

export type ValueRow = { key: string; value: string; type: "text" | "number" | "null" };
export const recordRows = (record: Record<string, string | number | null>): ValueRow[] => Object.entries(record).map(([key, value]) => ({ key, value: value === null ? "" : String(value), type: value === null ? "null" : typeof value === "number" ? "number" : "text" }));
export function rowsRecord(rows: ValueRow[]): Record<string, string | number | null> {
  const result: Record<string, string | number | null> = {};
  const seen = new Set<string>();
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) throw new Error("Assegna un nome a ogni campo aggiuntivo o rimuovi la riga vuota.");
    if (["__proto__", "prototype", "constructor"].includes(key) || seen.has(key)) throw new Error(`Nome di campo duplicato o non valido: ${key}`);
    seen.add(key);
    if (row.type === "number" && (!row.value.trim() || !Number.isFinite(Number(row.value)))) throw new Error(`Inserisci un numero valido per ${key}.`);
    result[key] = row.type === "null" ? null : row.type === "number" ? Number(row.value) : row.value;
  }
  return result;
}
export function RecordFields({ title, rows, onChange, numeric = false }: { title: string; rows: ValueRow[]; onChange: (rows: ValueRow[]) => void; numeric?: boolean }) {
  return <div className="admin-records">
    {rows.map((row, index) => <div className="admin-record-row" key={index}>
      <label><span className="sr-only">{title}: nome {index + 1}</span><input value={row.key} placeholder="Nome del campo" onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, key: e.target.value } : r))} /></label>
      <label><span className="sr-only">{title}: valore {index + 1}</span><input value={row.value} disabled={row.type === "null"} placeholder={row.type === "null" ? "Non disponibile" : "Valore"} onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, value: e.target.value } : r))} /></label>
      <label><span className="sr-only">{title}: formato {index + 1}</span><select value={row.type} onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, type: e.target.value as ValueRow["type"] } : r))}><option value="text">Testo</option>{numeric && <option value="number">Numero</option>}<option value="null">Non disponibile</option></select></label>
      <Button variant="ghost" aria-label={`Rimuovi ${title}: ${row.key || index + 1}`} onClick={() => onChange(rows.filter((_,i) => i !== index))}><Trash2 size={17} /></Button>
    </div>)}
    <Button onClick={() => onChange([...rows, { key: "", value: "", type: "text" }])}><Plus size={15} />Aggiungi campo</Button>
  </div>;
}
