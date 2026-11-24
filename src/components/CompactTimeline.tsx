import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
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
  useLocale();
  const { modern } = useWorkspacePresentation();
  const positions = compactTimelinePositions(match);
  const opponentsTracked = match.units.some(unit => unit.side === "opponent");
  const active = match.units.find(unit => unit.id === match.active?.unitId);
  const nextSide = actingSide(match);
  const currentOccupied = positions.some(position => position.current);
  const turn = match.closedAt ? "Closed match · read-only" : match.finished ? "Match finished"
    : active ? t("compacttimeline.p0.activating.p1", { p0: localize(sideName(active.side)), p1: active.name })
    : currentOccupied ? nextSide ? t("battlecompanion.p0.to.activate", { p0: sideName(nextSide) }) : "Opening tie: resolve at the table"
    : "No tracked tokens in the current round.";
  function token(unit: MatchUnit, index: number) {
    const activating = match.active?.unitId === unit.id;
    const contents = <><span className="compact-token-order">{localize(index + 1)}</span>
      <span className="compact-token-name">{unit.name}<small>{localize(activating ? "Activating" : index === 0 ? "Top of stack" : "In stack")}</small></span></>;
    return <li key={unit.id} className={`compact-token compact-token-${unit.side}${activating ? " is-active" : ""}`}>
      {onDetails ? <button type="button" aria-label={localize(modern ? undefined : t("compacttimeline.view.card.p0", { p0: unit.name }))} onClick={() => onDetails(unit.cardId)}>
        {localize(contents)}{modern && <span className="sr-only"> {t("compacttimeline.view.card")}</span>}<ChevronRight size={15} aria-hidden="true" />
      </button>
        : <div>{localize(contents)}</div>}
    </li>;
  }
  return <section className="compact-timeline" aria-label={t("compacttimeline.compact.timeline")}>
    <div className="compact-timeline-heading"><div><span className="eyebrow">{localize(opponentsTracked ? "TIMELINE" : "YOUR TIMELINE ONLY")}</span>
      <h2>{localize(match.finished ? "Timeline snapshot" : "Current & upcoming")}</h2></div><Clock3 size={20} aria-hidden="true" /></div>
    <p className="compact-timeline-now"><strong>{t("battlecompanion.phase")} {match.phase} {t("compacttimeline.round")} {match.round}</strong><span>{localize(turn)}</span></p>
    <div className="compact-timeline-positions">
      {positions.map(position => <section className={`compact-timeline-position${position.current ? " is-current" : ""}`} key={position.tick}
        aria-label={t("compacttimeline.phase.p0.round.p1.p2", { p0: position.phase, p1: position.round, p2: localize(position.current ? ", current round" : "") })}>
        <header><strong>{t("battlecompanion.phase")} {position.phase} {t("compacttimeline.round")} {position.round}</strong><span>{localize(position.phase > match.phases ? "After final phase" : position.current ? "Now" : "Upcoming")}</span></header>
        {(["me", "opponent"] as Side[]).map(side => {
          const units = position.units.filter(unit => unit.side === side);
          return units.length > 0 && <div className="compact-timeline-stack" key={side}><h3>{localize(side === "me" ? "Your stack" : "Opponent stack")}</h3><ol>{units.map(token)}</ol></div>;
        })}
      </section>)}
      {!positions.length && <p className="compact-timeline-empty">{t("compacttimeline.no.remaining.tracked.token.positions")}</p>}
    </div>
    <p className="compact-timeline-note">{localize(opponentsTracked ? "Stack order is shown separately for each player. Players alternate when both have tokens here." : "Opponent positions are not tracked. Record their activations manually.")}</p>
    <button type="button" className="button button-secondary compact-timeline-full" onClick={onShowFull}>{t("compacttimeline.show.full.timeline")}<ChevronRight size={16} aria-hidden="true" /></button>
  </section>;
}
