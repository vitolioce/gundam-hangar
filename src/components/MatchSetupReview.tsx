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
  const { squad, deck, opponent, phases, practiceConfirmed = false, onPracticeChange } = props;
  const review = matchSetupReview(props);
  const Icon = review.state === "ready" ? CheckCircle2 : review.state === "draft" ? CircleDashed : TriangleAlert;
  const heading = review.state === "ready" ? "Ready to start" : "Review before starting";
  return <section className={`match-setup-review match-setup-review-${review.state}`} aria-label="Pre-match review">
    <div className="match-setup-review-heading"><Icon size={19} aria-hidden="true" /><h3>{heading}</h3></div>
    <dl className="match-setup-review-grid">
      <div><dt>Your squad</dt><dd><strong>{squad?.name ?? "Choose a squad"}</strong>
        {squad && <span>{totalCards(squad)}/{requiredSquadSize(squad)} units</span>}
        {review.squadStatus && <BuildStatusBadge state={review.squadStatus.state} />}
      </dd></div>
      <div><dt>Tactics</dt><dd><strong>{deck?.name ?? "No tactics deck selected"}</strong>
        {deck ? <><span>{totalCards(deck)}/{review.tacticsTarget ?? "—"} cards</span><BuildStatusBadge state={review.deckStatus!.state} /></>
          : <span>Optional · manage your tactics at the table.</span>}
      </dd></div>
      <div><dt>Game length</dt><dd>{review.validPhases
        ? <><strong>{phases} phases · 10 rounds each</strong><span>{review.tacticsTarget} different tactics cards required.</span></>
        : <strong className="match-setup-review-error">Choose 2–100 whole game phases.</strong>}
      </dd></div>
      <div><dt>Opponent tracking</dt><dd><strong>{opponent?.name ?? "Manual opponent mode"}</strong>
        {opponent ? <><span>{totalCards(opponent)}/{requiredSquadSize(opponent)} units · both Timelines tracked</span><BuildStatusBadge state={review.opponentStatus!.state} /></>
          : <span>Only your tokens are tracked. Record enemy VP and activations manually; full turn order cannot be checked.</span>}
      </dd></div>
    </dl>
    {review.mismatchedDeck && <p className="match-setup-review-error">Choose a tactics deck linked to your squad.</p>}
    {review.needsPracticeConfirmation && <div className="match-practice-choice">
      <p>Some selected units or tactics need review. Complete or correct the build before regular play, or continue explicitly as a practice match.</p>
      {onPracticeChange && <label><input type="checkbox" checked={practiceConfirmed}
        onChange={event => onPracticeChange(event.target.checked)} />
        <span>Start a practice match with this incomplete or uncorrected composition.</span>
      </label>}
    </div>}
    <p className="match-setup-review-note">The match uses a separate snapshot. Later builder changes do not update a battle in progress.</p>
  </section>;
}
