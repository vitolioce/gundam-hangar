import { useId, useState } from "react";
import { Trophy } from "lucide-react";
import { sideName, type Match, type Side } from "../domain/match";
import { Button, Dialog } from "./ui";
import "../styles/quick-score.css";

export function quickScoreReview(match: Match, side: Side, amount: number) {
  const projected = match.scores[side] + amount;
  const error = match.finished || match.closedAt
    ? "This result is read-only."
    : !Number.isInteger(amount) || amount === 0 || amount < -9999 || amount > 9999
      ? "Enter a non-zero whole VP change between −9999 and 9999."
      : projected < 0 || projected > 999999
        ? "The resulting score must stay between 0 and 999999 VP."
        : null;
  return { projected, error };
}

export default function QuickScoreDialog({ match, onClose, onRecord }: {
  match: Match;
  onClose: () => void;
  onRecord: (side: Side, amount: number, reason: string) => boolean;
}) {
  const [side, setSide] = useState<Side>("me");
  const [amount, setAmount] = useState("2");
  const [reason, setReason] = useState("Objective");
  const [error, setError] = useState("");
  const id = useId();
  const review = quickScoreReview(match, side, Number(amount));
  const readOnly = Boolean(match.finished || match.closedAt);
  return <Dialog title={readOnly ? "Final score" : "Record victory points"} onClose={onClose} className="quick-score-dialog">
    <div className="quick-score-totals" aria-label="Current victory points">
      {(["me", "opponent"] as const).map(player => <div className={player} key={player}><span>{sideName(player)}</span><strong>{match.scores[player]}<small> VP</small></strong></div>)}
    </div>
    {readOnly ? <>
      <p className="quick-score-readonly">This match has finished. Its score is read-only here.{match.closedAt ? " The result is permanently closed." : " Use Undo in the match to correct the final phase."}</p>
      <div className="quick-score-actions"><Button onClick={onClose}>Close</Button></div>
    </> : <form onSubmit={event => {
      event.preventDefault();
      if (review.error) { setError(review.error); return; }
      try {
        if (onRecord(side, Number(amount), reason.trim() || "Manual score correction")) onClose();
        else setError("The score was not recorded. Check saved data and try again; your entry is still here.");
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "The score was not recorded. Try again.");
      }
    }}>
      <fieldset className="quick-score-player"><legend>Scoring player</legend>
        <div>{(["me", "opponent"] as const).map(player => <Button key={player} aria-pressed={side === player} onClick={() => { setSide(player); setError(""); }}>{sideName(player)}</Button>)}</div>
      </fieldset>
      <label className="quick-score-field" htmlFor={`${id}-amount`}>VP change
        <input id={`${id}-amount`} className="text-input" type="number" step={1} min={-9999} max={9999} required value={amount}
          aria-describedby={`${id}-projection`} onChange={event => { setAmount(event.target.value); setError(""); }} />
      </label>
      <div className="quick-score-presets" aria-label="Quick VP changes">{[1, 2, 3].map(value => <Button key={value} onClick={() => { setAmount(String(value)); setError(""); }}>+{value} VP</Button>)}</div>
      <label className="quick-score-field" htmlFor={`${id}-reason`}>Reason
        <input id={`${id}-reason`} className="text-input" maxLength={200} value={reason} onChange={event => setReason(event.target.value)} placeholder="Objective, Garrison, manual correction…" />
      </label>
      <p id={`${id}-projection`} className="quick-score-projection" aria-live="polite">
        {review.error ? review.error : <>{sideName(side)}: <strong>{match.scores[side]} → {review.projected} VP</strong></>}
      </p>
      {error && <p className="quick-score-error" role="alert">{error}</p>}
      <div className="quick-score-actions">
        <Button variant="primary" type="submit" disabled={Boolean(review.error)}><Trophy size={17} />Record {Number(amount) > 0 ? "+" : ""}{amount || "0"} VP</Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </form>}
  </Dialog>;
}
