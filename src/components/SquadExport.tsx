import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download } from "lucide-react";
import { squadExportFilename, squadExportText, type SquadExportData, type SquadExportRow } from "../domain/squad-export";
import { renderSquadPng } from "../lib/squad-export-image";
import { Button } from "./ui";
import "../styles/squad-export.css";

export default function SquadExport({ data }: { data: SquadExportData }) {
  useLocale();
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [manualText, setManualText] = useState("");
  const [download, setDownload] = useState<string>();
  const manual = useRef<HTMLTextAreaElement>(null);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    setMounted(true);
    return () => { live.current = false; };
  }, []);
  useEffect(() => {
    if (manualText) {
      manual.current?.focus();
      manual.current?.select();
    }
  }, [manualText]);
  useEffect(() => () => { if (download) URL.revokeObjectURL(download); }, [download]);

  async function copy() {
    const value = squadExportText(data);
    setError("");
    setMessage("");
    setManualText("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error();
      await navigator.clipboard.writeText(value);
      if (live.current) setMessage("Squad copied to clipboard.");
    } catch {
      if (!live.current) return;
      setManualText(value);
      setMessage("Automatic copying is unavailable. Copy the selected text manually.");
    }
  }

  async function exportImage() {
    setBusy(true);
    setMessage("Preparing squad image…");
    setError("");
    try {
      const { blob, missingImages } = await renderSquadPng(data);
      if (!live.current) return;
      const url = URL.createObjectURL(blob);
      setDownload(url);
      const link = document.createElement("a");
      link.href = url;
      link.download = squadExportFilename(data.name);
      document.body.append(link);
      link.click();
      link.remove();
      setMessage(missingImages
        ? t("locale.missingImages", { count: missingImages })
        : "Squad PNG ready.");
    } catch (cause) {
      if (!live.current) return;
      setMessage("");
      setError(cause instanceof Error ? cause.message : "Unable to create the squad image. Try Copy as Text or Print Squad.");
    } finally {
      if (live.current) setBusy(false);
    }
  }

  return <>
    <details className="squad-export">
      <summary className="button button-primary"><Download size={16} /> {t("squadexport.export.squad")}</summary>
      <div className="squad-export-options">
        <Button onClick={copy}>{t("squadexport.copy.as.text")}</Button>
        <Button onClick={exportImage} disabled={busy}>{localize(busy ? "Preparing image…" : "Export as Image")}</Button>
        <Button disabled={!mounted} onClick={() => {
          setMessage(""); setError("");
          try { window.print(); } catch { setError("Printing is unavailable in this browser."); }
        }}>{t("squadexport.print.squad")}</Button>
        <p role="status">{localizeNotice(message)}</p>
        {error && <p role="alert">{localizeNotice(error)}</p>}
        {manualText && <textarea aria-label={t("squadexport.squad.export.text")} rows={6} value={manualText} readOnly ref={manual} />}
        {download && <a className="text-link" href={download} download={squadExportFilename(data.name)}
          onClick={event => { event.currentTarget.download = squadExportFilename(data.name); }}>{t("squadexport.download.png")}</a>}
      </div>
    </details>
    {localize(mounted && createPortal(<PrintSheet data={data} />, document.body))}
  </>;
}

function PrintList({ title, rows, empty }: { title: string; rows: SquadExportRow[]; empty: string }) {
  useLocale();
  return <section>
    <h2>{localize(title)}</h2>
    {rows.length ? <ul>{rows.map((row, index) => <li key={index}>
      <strong>{row.quantity}× {row.name}</strong>
      {row.details && <span> · {localize(row.details)}</span>}
    </li>)}</ul> : <p>{localize(empty)}</p>}
  </section>;
}

function PrintSheet({ data }: { data: SquadExportData }) {
  useLocale();
  return <article className="squad-print-sheet">
    <header>
      <p>{t("squadexport.gundam.hangar.squad.export")}</p>
      <h1>{data.name}</h1>
      <p>{localize(data.composition)}</p>
    </header>
    <PrintList title={t("builder.units")} rows={data.units} empty="No units selected." />
    <PrintList title={localize(data.deckName ? `Tactics · ${data.deckName}` : "Tactics")} rows={data.tactics}
      empty={data.deckName ? "No Tactics selected." : "No linked Tactics deck."} />
    <section className="squad-print-notes"><h2>{t("squadexport.notes")}</h2><div /><div /></section>
    <footer>{t("squadexport.generated.with.gundam.hangar")}</footer>
  </article>;
}
