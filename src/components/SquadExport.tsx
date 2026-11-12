import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download } from "lucide-react";
import { squadExportFilename, squadExportText, type SquadExportData, type SquadExportRow } from "../domain/squad-export";
import { renderSquadPng } from "../lib/squad-export-image";
import { Button } from "./ui";
import "../styles/squad-export.css";

export default function SquadExport({ data }: { data: SquadExportData }) {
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
        ? `PNG ready. ${missingImages} unit ${missingImages === 1 ? "image was" : "images were"} unavailable and replaced with placeholders.`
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
      <summary className="button button-primary"><Download size={16} /> Export Squad</summary>
      <div className="squad-export-options">
        <Button onClick={copy}>Copy as Text</Button>
        <Button onClick={exportImage} disabled={busy}>{busy ? "Preparing image…" : "Export as Image"}</Button>
        <Button disabled={!mounted} onClick={() => {
          setMessage(""); setError("");
          try { window.print(); } catch { setError("Printing is unavailable in this browser."); }
        }}>Print Squad</Button>
        <p role="status">{message}</p>
        {error && <p role="alert">{error}</p>}
        {manualText && <textarea aria-label="Squad export text" rows={6} value={manualText} readOnly ref={manual} />}
        {download && <a className="text-link" href={download} download={squadExportFilename(data.name)}
          onClick={event => { event.currentTarget.download = squadExportFilename(data.name); }}>Download PNG</a>}
      </div>
    </details>
    {mounted && createPortal(<PrintSheet data={data} />, document.body)}
  </>;
}

function PrintList({ title, rows, empty }: { title: string; rows: SquadExportRow[]; empty: string }) {
  return <section>
    <h2>{title}</h2>
    {rows.length ? <ul>{rows.map((row, index) => <li key={index}>
      <strong>{row.quantity}× {row.name}</strong>
      {row.details && <span> · {row.details}</span>}
    </li>)}</ul> : <p>{empty}</p>}
  </section>;
}

function PrintSheet({ data }: { data: SquadExportData }) {
  return <article className="squad-print-sheet">
    <header>
      <p>GUNDAM HANGAR / SQUAD EXPORT</p>
      <h1>{data.name}</h1>
      <p>{data.composition}</p>
    </header>
    <PrintList title="Units" rows={data.units} empty="No units selected." />
    <PrintList title={data.deckName ? `Tactics · ${data.deckName}` : "Tactics"} rows={data.tactics}
      empty={data.deckName ? "No Tactics selected." : "No linked Tactics deck."} />
    <section className="squad-print-notes"><h2>Notes</h2><div /><div /></section>
    <footer>Generated with Gundam Hangar</footer>
  </article>;
}
