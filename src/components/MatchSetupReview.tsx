import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { CheckCircle2, CircleDashed, TriangleAlert } from "lucide-react";
import type { Build, Card } from "../domain/schemas";
import { buildStatus, type BuildState } from "../domain/build-status";
import { requiredSquadSize, tacticsCountForPhases } from "../domain/rules";
import { totalCards } from "../domain/builds";
import { BuildStatusBadge } from "./BuildValidation";
import "../styles/match-setup-review.css";

export interface MatchSetupReviewProps {
  squad?: Build;
  deck?: Build;
  opponent?: Build;
  phases: number;
  cards: Card[];
  builds: Build[];
  practiceConfirmed?: boolean;
  onPracticeChange?: (confirmed: boolean) => void;
}

export function matchSetupReview({ squad, deck, opponent, phases, cards, builds }: MatchSetupReviewProps) {
  const validPhases = Number.isInteger(phases) && phases >= 2 && phases <= 100;
  const planned = squad ? { ...squad, phases: validPhases ? phases : 2 } : undefined;
  const plannedBuilds = planned ? [...builds.filter(build => build.id !== planned.id), planned] : builds;
  const squadStatus = planned ? buildStatus(planned, cards, plannedBuilds) : undefined;
  const deckStatus = deck ? buildStatus(deck, cards, plannedBuilds) : undefined;
  const opponentStatus = opponent ? buildStatus(opponent, cards, plannedBuilds) : undefined;
  const mismatchedDeck = Boolean(deck && deck.squadId !== squad?.id);
  const states = [squadStatus?.state, deckStatus?.state, opponentStatus?.state];
  const state: BuildState = !squad || !validPhases || mismatchedDeck || states.includes("review")
    ? "review" : states.includes("draft") ? "draft" : "ready";
  return {
    state, validPhases, mismatchedDeck, squadStatus, deckStatus, opponentStatus,
    tacticsTarget: validPhases ? tacticsCountForPhases(phases) : null,
    needsPracticeConfirmation: Boolean(squad && validPhases && !mismatchedDeck && state !== "ready"),
  };
}

export default function MatchSetupReview(props: MatchSetupReviewProps) {
  useLocale();
  const { squad, deck, opponent, phases, practiceConfirmed = false, onPracticeChange } = props;
  const review = matchSetupReview(props);
  const Icon = review.state === "ready" ? CheckCircle2 : review.state === "draft" ? CircleDashed : TriangleAlert;
  const heading = review.state === "ready" ? "Ready to start" : "Review before starting";
  return <section className={`match-setup-review match-setup-review-${review.state}`} aria-label={t("matchsetupreview.pre.match.review")}>
    <div className="match-setup-review-heading"><Icon size={19} aria-hidden="true" /><h3>{localize(heading)}</h3></div>
    <dl className="match-setup-review-grid">
      <div><dt>{t("battlecompanion.your.squad")}</dt><dd><strong>{localize(squad?.name ?? "Choose a squad")}</strong>
        {squad && <span>{localize(totalCards(squad))}/{localize(requiredSquadSize(squad))} {t("builder.units.2")}</span>}
        {review.squadStatus && <BuildStatusBadge state={review.squadStatus.state} />}
      </dd></div>
      <div><dt>{t("builder.tactics")}</dt><dd><strong>{localize(deck?.name ?? "No tactics deck selected")}</strong>
        {deck ? <><span>{localize(totalCards(deck))}/{localize(review.tacticsTarget ?? "—")} {t("matchsetupreview.cards")}</span><BuildStatusBadge state={review.deckStatus!.state} /></>
          : <span>{t("matchsetupreview.optional.manage.your.tactics.at.the.table")}</span>}
      </dd></div>
      <div><dt>{t("matchsetupreview.game.length")}</dt><dd>{review.validPhases
        ? <><strong>{localize(phases)} {t("matchsetupreview.phases.10.rounds.each")}</strong><span>{localize(review.tacticsTarget)} {t("matchsetupreview.different.tactics.cards.required")}</span></>
        : <strong className="match-setup-review-error">{t("matchsetupreview.choose.2.100.whole.game.phases")}</strong>}
      </dd></div>
      <div><dt>{t("matchsetupreview.opponent.tracking")}</dt><dd><strong>{localize(opponent?.name ?? "Manual opponent mode")}</strong>
        {opponent ? <><span>{localize(totalCards(opponent))}/{localize(requiredSquadSize(opponent))} {t("matchsetupreview.units.both.timelines.tracked")}</span><BuildStatusBadge state={review.opponentStatus!.state} /></>
          : <span>{t("matchsetupreview.only.your.tokens.are.tracked.record.enemy.vp.and")}</span>}
      </dd></div>
    </dl>
    {review.mismatchedDeck && <p className="match-setup-review-error">{t("matchsetupreview.choose.a.tactics.deck.linked.to.your.squad")}</p>}
    {review.needsPracticeConfirmation && <div className="match-practice-choice">
      <p>{t("matchsetupreview.some.selected.units.or.tactics.need.review.complete.or")}</p>
      {onPracticeChange && <label><input type="checkbox" checked={practiceConfirmed}
        onChange={event => onPracticeChange(event.target.checked)} />
        <span>{t("matchsetupreview.start.a.practice.match.with.this.incomplete.or.uncorrected")}</span>
      </label>}
    </div>}
    <p className="match-setup-review-note">{t("matchsetupreview.the.match.uses.a.separate.snapshot.later.builder.changes")}</p>
  </section>;
}
