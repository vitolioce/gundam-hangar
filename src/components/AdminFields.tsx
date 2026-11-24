import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "./ui";

export type ValueRow = { key: string; value: string; type: "text" | "number" | "null" };
export const recordRows = (record: Record<string, string | number | null>): ValueRow[] => Object.entries(record).map(([key, value]) => ({ key, value: value === null ? "" : String(value), type: value === null ? "null" : typeof value === "number" ? "number" : "text" }));
export function rowsRecord(rows: ValueRow[]): Record<string, string | number | null> {
  const result: Record<string, string | number | null> = {};
  const seen = new Set<string>();
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) throw new Error("Name each additional field or remove the empty row.");
    if (["__proto__", "prototype", "constructor"].includes(key) || seen.has(key)) throw new Error(t("adminfields.duplicate.or.invalid.field.name.p0", { p0: key }));
    seen.add(key);
    if (row.type === "number" && (!row.value.trim() || !Number.isFinite(Number(row.value)))) throw new Error(t("adminfields.enter.a.valid.number.for.p0", { p0: key }));
    result[key] = row.type === "null" ? null : row.type === "number" ? Number(row.value) : row.value;
  }
  return result;
}
export function RecordFields({ title, rows, onChange, numeric = false }: { title: string; rows: ValueRow[]; onChange: (rows: ValueRow[]) => void; numeric?: boolean }) {
  useLocale();
  return <div className="admin-records">
    {rows.map((row, index) => <div className="admin-record-row" key={index}>
      <label><span className="sr-only">{localize(title)}{t("adminfields.name")} {localize(index + 1)}</span><input value={row.key} placeholder={t("adminfields.field.name")} onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, key: e.target.value } : r))} /></label>
      <label><span className="sr-only">{localize(title)}{t("adminfields.value")} {localize(index + 1)}</span><input value={row.value} disabled={row.type === "null"} placeholder={localize(row.type === "null" ? "Not available" : "Value")} onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, value: e.target.value } : r))} /></label>
      <label><span className="sr-only">{localize(title)}{t("adminfields.format")} {localize(index + 1)}</span><select value={row.type} onChange={e => onChange(rows.map((r,i) => i === index ? { ...r, type: e.target.value as ValueRow["type"] } : r))}><option value="text">{t("adminfields.text")}</option>{numeric && <option value="number">{t("adminfields.number")}</option>}<option value="null">{t("adminfields.not.available")}</option></select></label>
      <Button variant="ghost" aria-label={t("adminfields.remove.p0.p1", { p0: localize(title), p1: row.key || index + 1 })} onClick={() => onChange(rows.filter((_,i) => i !== index))}><Trash2 size={17} /></Button>
    </div>)}
    <Button onClick={() => onChange([...rows, { key: "", value: "", type: "text" }])}><Plus size={15} />{t("adminfields.add.field")}</Button>
  </div>;
}
