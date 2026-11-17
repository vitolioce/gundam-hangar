import { ChevronRight, Clock3 } from "lucide-react";
import { actingSide, currentTick, positionAt, sideName, type Match, type MatchUnit, type Side } from "../domain/match";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import "../styles/compact-timeline.css";

export function compactTimelinePositions(match: Match) {
  const now = currentTick(match);
  return [...new Set(match.units.filter(unit => unit.nextTick >= now).map(unit => unit.nextTick))]
    .sort((a, b) => a - b).slice(0, 3)
    .map(tick => ({ tick, ...positionAt(tick), current: tick === now,
      units: match.units.filter(unit => unit.nextTick === tick).sort((a, b) => a.order - b.order) }));
}

export default function CompactTimeline({ match, onShowFull, onDetails }: {
  match: Match;
  onShowFull: () => void;
  onDetails?: (cardId: string) => void;
}) {
  const { modern } = useWorkspacePresentation();
  const positions = compactTimelinePositions(match);
  const opponentsTracked = match.units.some(unit => unit.side === "opponent");
  const active = match.units.find(unit => unit.id === match.active?.unitId);
  const nextSide = actingSide(match);
  const currentOccupied = positions.some(position => position.current);
  const turn = match.closedAt ? "Closed match · read-only" : match.finished ? "Match finished"
    : active ? `${sideName(active.side)} activating: ${active.name}`
    : currentOccupied ? nextSide ? `${sideName(nextSide)} to activate` : "Opening tie: resolve at the table"
    : "No tracked tokens in the current round.";
  function token(unit: MatchUnit, index: number) {
    const activating = match.active?.unitId === unit.id;
    const contents = <><span className="compact-token-order">{index + 1}</span>
      <span className="compact-token-name">{unit.name}<small>{activating ? "Activating" : index === 0 ? "Top of stack" : "In stack"}</small></span></>;
    return <li key={unit.id} className={`compact-token compact-token-${unit.side}${activating ? " is-active" : ""}`}>
      {onDetails ? <button type="button" aria-label={modern ? undefined : `View card: ${unit.name}`} onClick={() => onDetails(unit.cardId)}>
        {contents}{modern && <span className="sr-only"> View card</span>}<ChevronRight size={15} aria-hidden="true" />
      </button>
        : <div>{contents}</div>}
    </li>;
  }
  return <section className="compact-timeline" aria-label="Compact Timeline">
    <div className="compact-timeline-heading"><div><span className="eyebrow">{opponentsTracked ? "TIMELINE" : "YOUR TIMELINE ONLY"}</span>
      <h2>{match.finished ? "Timeline snapshot" : "Current & upcoming"}</h2></div><Clock3 size={20} aria-hidden="true" /></div>
    <p className="compact-timeline-now"><strong>Phase {match.phase} · round {match.round}</strong><span>{turn}</span></p>
    <div className="compact-timeline-positions">
      {positions.map(position => <section className={`compact-timeline-position${position.current ? " is-current" : ""}`} key={position.tick}
        aria-label={`Phase ${position.phase}, round ${position.round}${position.current ? ", current round" : ""}`}>
        <header><strong>Phase {position.phase} · round {position.round}</strong><span>{position.phase > match.phases ? "After final phase" : position.current ? "Now" : "Upcoming"}</span></header>
        {(["me", "opponent"] as Side[]).map(side => {
          const units = position.units.filter(unit => unit.side === side);
          return units.length > 0 && <div className="compact-timeline-stack" key={side}><h3>{side === "me" ? "Your stack" : "Opponent stack"}</h3><ol>{units.map(token)}</ol></div>;
        })}
      </section>)}
      {!positions.length && <p className="compact-timeline-empty">No remaining tracked token positions.</p>}
    </div>
    <p className="compact-timeline-note">{opponentsTracked ? "Stack order is shown separately for each player. Players alternate when both have tokens here." : "Opponent positions are not tracked. Record their activations manually."}</p>
    <button type="button" className="button button-secondary compact-timeline-full" onClick={onShowFull}>Show full Timeline<ChevronRight size={16} aria-hidden="true" /></button>
  </section>;
}
