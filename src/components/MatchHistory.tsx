import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useState } from "react";
import { Download, Play, Trash2 } from "lucide-react";
import { matchFile, type Match } from "../domain/match";
import { downloadJson } from "../lib/files";
import { Button, Dialog } from "./ui";
import "../styles/match-history.css";

export default function MatchHistory({ matches, activeId, onResume, onDelete, onClose }: {
  matches: Match[];
  activeId?: string;
  onResume: (id: string) => boolean;
  onDelete: (id: string) => boolean;
  onClose: () => void;
}) {
  useLocale();
  const [deleting, setDeleting] = useState<Match | null>(null);
  const [error, setError] = useState("");
  return <Dialog title={localize(deleting ? "Delete this saved match?" : "Match history")} onClose={onClose} className="match-history-dialog">
    {error && <p role="alert">{localizeNotice(error)}</p>}
    {deleting ? <>
      <p>{t("battlecompanion.delete")}{deleting.name}{t("matchhistory.including.its.score.notes.and.undo.history.this.cannot")}</p>
      <div className="match-history-actions">
        <Button onClick={() => downloadJson(matchFile(deleting), "hangar-match-backup.json")}><Download size={16} />{t("library.export.first")}</Button>
        <Button variant="danger" onClick={() => { if (onDelete(deleting.id)) { setDeleting(null); setError(""); } else setError("The match could not be deleted. Your saved data is preserved; check browser storage and try again."); }}><Trash2 size={16} />{t("matchhistory.delete.permanently")}</Button>
        <Button onClick={() => { setDeleting(null); setError(""); }}>{t("admin.cancel")}</Button>
      </div>
    </> : <>
      <p>{t("matchhistory.resume.an.unfinished.game.or.review.a.result.each")}</p>
      {!matches.length && <p className="match-history-empty">{t("matchhistory.no.saved.matches.yet.start.a.battle.to.create")}</p>}
      <div className="match-history-list">{matches.map(match => <article key={match.id}>
        <div className="match-history-title"><h3>{match.name}</h3><span>{localize(match.closedAt ? "Closed result" : match.finished ? "Finished" : "In progress")}{localize(match.id === activeId ? " · Current" : "")}</span></div>
        <p>{localize(match.squadName)}{localize(match.opponentSquadName ? ` vs ${match.opponentSquadName}` : " · Manual opponent")}</p>
        <div className="match-history-score"><strong>{localize(match.scores.me)} — {localize(match.scores.opponent)} {t("matchhistory.vp")}</strong><span>{t("battlecompanion.phase")} {match.phase}/{match.phases} {t("compacttimeline.round")} {match.round}/10</span></div>
        <small>{t("library.updated")} {localize(new Date(match.updatedAt).toLocaleString("en-GB"))}</small>
        <div className="match-history-actions">
          <Button variant="primary" onClick={() => { if (onResume(match.id)) onClose(); else setError("The match could not be opened. Check browser storage and try again."); }}><Play size={15} />{localize(match.finished ? "View result" : "Resume match")}</Button>
          <Button aria-label={t("library.export.p0", { p0: match.name })} onClick={() => downloadJson(matchFile(match), "hangar-match.json")}><Download size={16} />{t("matchhistory.export")}</Button>
          <Button variant="ghost" aria-label={t("library.delete.p0", { p0: match.name })} onClick={() => { setDeleting(match); setError(""); }}><Trash2 size={16} />{t("matchhistory.delete")}</Button>
        </div>
      </article>)}</div>
    </>}
  </Dialog>;
}
