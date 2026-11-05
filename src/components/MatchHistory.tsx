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
  const [deleting, setDeleting] = useState<Match | null>(null);
  const [error, setError] = useState("");
  return <Dialog title={deleting ? "Delete this saved match?" : "Match history"} onClose={onClose} className="match-history-dialog">
    {error && <p role="alert">{error}</p>}
    {deleting ? <>
      <p>Delete “{deleting.name}”, including its score, notes and Undo history? This cannot be undone. Your squads, tactics decks and other matches are kept.</p>
      <div className="match-history-actions">
        <Button onClick={() => downloadJson(matchFile(deleting), "hangar-match-backup.json")}><Download size={16} />Export first</Button>
        <Button variant="danger" onClick={() => { if (onDelete(deleting.id)) { setDeleting(null); setError(""); } else setError("The match could not be deleted. Your saved data is preserved; check browser storage and try again."); }}><Trash2 size={16} />Delete permanently</Button>
        <Button onClick={() => { setDeleting(null); setError(""); }}>Cancel</Button>
      </div>
    </> : <>
      <p>Resume an unfinished game or review a result. Each match keeps its own Timeline, score and Undo history.</p>
      {!matches.length && <p className="match-history-empty">No saved matches yet. Start a battle to create your first entry.</p>}
      <div className="match-history-list">{matches.map(match => <article key={match.id}>
        <div className="match-history-title"><h3>{match.name}</h3><span>{match.closedAt ? "Closed result" : match.finished ? "Finished" : "In progress"}{match.id === activeId ? " · Current" : ""}</span></div>
        <p>{match.squadName}{match.opponentSquadName ? ` vs ${match.opponentSquadName}` : " · Manual opponent"}</p>
        <div className="match-history-score"><strong>{match.scores.me} — {match.scores.opponent} VP</strong><span>Phase {match.phase}/{match.phases} · round {match.round}/10</span></div>
        <small>Updated {new Date(match.updatedAt).toLocaleString("en-GB")}</small>
        <div className="match-history-actions">
          <Button variant="primary" onClick={() => { if (onResume(match.id)) onClose(); else setError("The match could not be opened. Check browser storage and try again."); }}><Play size={15} />{match.finished ? "View result" : "Resume match"}</Button>
          <Button aria-label={`Export ${match.name}`} onClick={() => downloadJson(matchFile(match), "hangar-match.json")}><Download size={16} />Export</Button>
          <Button variant="ghost" aria-label={`Delete ${match.name}`} onClick={() => { setDeleting(match); setError(""); }}><Trash2 size={16} />Delete</Button>
        </div>
      </article>)}</div>
    </>}
  </Dialog>;
}
