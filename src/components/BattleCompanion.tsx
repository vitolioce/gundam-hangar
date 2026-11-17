import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  SlidersHorizontal,
  ChevronRight,
  Download,
  Flag,
  Plus,
  RotateCcw,
  Save,
  Swords,
  Trophy,
  Upload,
  Trash2,
} from "lucide-react";
import {
  canCreateDeck,
  tacticsCountForPhases,
  gamePhases,
  validateBuild,
} from "../domain/rules";
import {
  actingSide,
  canEndPhase,
  createMatch,
  currentTick,
  dueUnits,
  matchFile,
  matchResult,
  parseMatchFile,
  phaseEndTick,
  positionAt,
  sideName,
  startIssue,
  type Match,
  type MatchAction,
  type MatchUnit,
  type Side,
} from "../domain/match";
import type { Build, Card } from "../domain/schemas";
import { useMatch } from "../hooks/useMatch";
import { downloadJson } from "../lib/files";
import MatchUnitCard from "./MatchUnitCard";
import MatchHistory from "./MatchHistory";
import MatchSetupReview, { matchSetupReview } from "./MatchSetupReview";
import CompactTimeline from "./CompactTimeline";
import ActiveUnitControls from "./ActiveUnitControls";
import QuickScoreDialog from "./QuickScoreDialog";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { Button, Dialog, SectionHeading } from "./ui";
import "../styles/battle-focus.css";

import { useWorkspacePresentation } from "./WorkspacePresentation";

function MatchSetup({
  builds,
  cards,
  preferredSquadId,
  onStart,
  onCancel,
}: {
  builds: Build[];
  cards: Card[];
  preferredSquadId?: string;
  onStart: (match: Match) => void;
  onCancel?: () => void;
}) {
  const { href } = useWorkspacePresentation();
  const squads = builds.filter((build) => build.kind === "squad");
  const initial =
    squads.find((build) => build.id === preferredSquadId) ??
    squads.find((build) => canCreateDeck(build, cards)) ??
    squads[0];
  const [squadId, setSquadId] = useState(initial?.id ?? ""),
    [opponentId, setOpponentId] = useState(""),
    [deckId, setDeckId] = useState("");
  const [name, setName] = useState("New battle"),
    [phases, setPhases] = useState(gamePhases(initial)),
    [first, setFirst] = useState("");
  const [error, setError] = useState("");
  const [practiceConfirmed, setPracticeConfirmed] = useState(false);
  useEffect(() => { setPracticeConfirmed(false); }, [squadId, deckId, opponentId, phases]);
  const squad = squads.find((build) => build.id === squadId),
    opponent = squads.find((build) => build.id === opponentId),
    decks = builds.filter(
      (build) => build.kind === "deck" && build.squadId === squadId,
    ),
    deck = decks.find((build) => build.id === deckId);
  const review = matchSetupReview({ squad, deck, opponent, phases, cards, builds });
  const planningSquad = squad
    ? {
        ...squad,
        phases: Number.isInteger(phases) ? phases : 2,
        scenario: {
          ...squad.scenario,
          name: squad.scenario?.name ?? "",
          phases: Number.isInteger(phases) ? phases : 2,
        },
      }
    : undefined;
  const planningBuilds = builds.map((build) =>
    build.id === squadId && planningSquad ? planningSquad : build,
  );
  const issues = [
    ...(squad ? validateBuild(squad, cards) : []),
    ...(deck ? validateBuild(deck, cards, planningBuilds) : []),
    ...(opponent ? validateBuild(opponent, cards) : []),
  ];
  return (
    <section className="match-setup">
      <div>
        <span className="eyebrow">PREPARE THE TABLE</span>
        <h2>Start a battle</h2>
        <p>
          Choose your saved squad. The companion copies its HP, VP, and starting
          TL into the match, so later catalog or squad edits do not change a
          battle in progress.
        </p>
      </div>
      {!squads.length ? (
        <p>
          Create a squad in{" "}
          <a className="text-link" href={href("squad")}>
            Squad &amp; Tactics Builder
          </a>{" "}
          first.
        </p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            try {
              if (!squad) throw new Error("Choose your squad.");
              if (!review.validPhases || review.mismatchedDeck) throw new Error("Review the selected game phases and tactics deck.");
              if (review.needsPracticeConfirmation && !practiceConfirmed) throw new Error("Confirm practice mode or complete your selected builds before starting.");
              onStart(
                createMatch(squad, cards, {
                  opponent,
                  deck,
                  name,
                  phases,
                  firstPlayer: first ? (first as Side) : null,
                }),
              );
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Unable to start this match.",
              );
            }
          }}
        >
          <p>
            Prepare {tacticsCountForPhases(phases)} different tactics cards
            for this match length (+3 per phase beyond two). Deck composition
            warnings are shown below.
          </p>
          <div className="match-setup-fields">
            <label>
              Match name
              <input
                className="text-input"
                value={name}
                maxLength={160}
                required
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Your squad
              <select
                className="text-input"
                value={squadId}
                onChange={(event) => {
                  setSquadId(event.target.value);
                  setDeckId("");
                  setPhases(
                    gamePhases(squads.find((build) => build.id === event.target.value)),
                  );
                }}
              >
                {squads.map((build) => (
                  <option value={build.id} key={build.id}>
                    {build.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Your tactics deck (optional)
              <select
                className="text-input"
                value={deckId}
                onChange={(event) => setDeckId(event.target.value)}
              >
                <option value="">No deck selected</option>
                {decks.map((build) => (
                  <option value={build.id} key={build.id}>
                    {build.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Opponent squad (optional)
              <select
                className="text-input"
                value={opponentId}
                onChange={(event) => setOpponentId(event.target.value)}
              >
                <option value="">Track opponent VP manually</option>
                {squads.map((build) => (
                  <option value={build.id} key={build.id}>
                    {build.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Number of phases
              <input
                className="text-input"
                type="number"
                min={2}
                max={100}
                value={phases}
                required
                onChange={(event) => setPhases(event.target.valueAsNumber)}
              />
            </label>
            <label>
              Opening tie roll winner
              <select
                className="text-input"
                value={first}
                onChange={(event) => setFirst(event.target.value)}
              >
                <option value="">Resolve at the table if tied</option>
                <option value="me">You</option>
                <option value="opponent">Opponent</option>
              </select>
            </label>
          </div>
          <p>
            Scenario:{" "}
            <strong>
              {squad?.scenario?.name || "Enter scenario goals at the table"}
            </strong>
            . Standard game: two phases of ten rounds. Each player draws three
            tactics cards at the start.
          </p>
          {!opponent && (
            <p className="match-caution">
              Without opponent tokens, this tracks your Timeline only. Record
              their VP and activations manually; the companion cannot determine
              a complete activation order.
            </p>
          )}
          <MatchSetupReview squad={squad} deck={deck} opponent={opponent} phases={phases} cards={cards} builds={builds}
            practiceConfirmed={practiceConfirmed} onPracticeChange={setPracticeConfirmed} />
          {!!issues.length && (
            <details className="match-rule-reference">
              <summary>Composition reminders ({issues.length})</summary>
              <ul>
                {issues.map((issue, index) => (
                  <li
                    key={index}
                    className={issue.severity === "error" ? "error-text" : ""}
                  >
                    {issue.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <div className="match-toolbar">
            <Button
              type="submit"
              variant="primary"
              disabled={!squad || !canCreateDeck(squad, cards) || !review.validPhases || review.mismatchedDeck || (review.needsPracticeConfirmation && !practiceConfirmed)}
            >
              <Swords size={16} />
              Start match
            </Button>
            {onCancel && (
              <Button onClick={onCancel}>Return to current match</Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
function ActivationPanel({
  match,
  onAction,
}: {
  match: Match;
  onAction: (action: MatchAction) => void;
}) {
  const unit = match.units.find((unit) => unit.id === match.active?.unitId);
  const [cost, setCost] = useState(""),
    [extra, setExtra] = useState("0");
  const [primaryKind, setPrimaryKind] = useState<
    "attack" | "dash" | "energize" | "rescue"
  >("attack");
  useEffect(() => {
    setCost("");
    setExtra("0");
    setPrimaryKind("attack");
  }, [match.active?.unitId]);
  if (!unit || !match.active) return null;
  return (
    <section className="match-activation" aria-label="Current activation">
      <span className="eyebrow">
        {sideName(unit.side).toUpperCase()} / ACTIVATING
      </span>
      <h2>{unit.name}</h2>
      <div className="activation-vitals">
        <span><strong>{unit.hp}/{unit.maxHp}</strong> HP</span>
        <span><strong>{unit.energy}</strong> Energy</span>
        <span><strong>{match.active.spent}</strong> TL paid</span>
      </div>
      <div className="activation-summary">
        <span>{match.active.spent} TL paid this activation</span>
        <span>
          {match.active.primary
            ? "Primary action recorded"
            : "One primary action required"}
        </span>
      </div>
      <div className="match-primary-actions">
        <label>
          Primary action
          <select
            className="text-input"
            value={primaryKind}
            onChange={(event) =>
              setPrimaryKind(event.target.value as typeof primaryKind)
            }
          >
            <option value="attack">Attack</option>
            <option value="dash">Dash</option>
            <option value="energize">Energize</option>
            <option value="rescue">Rescue Garrison</option>
          </select>
        </label>
        <label>
          Actual primary TL cost
          <input
            className="text-input"
            inputMode="numeric"
            type="number"
            min={1}
            max={100}
            value={cost}
            onChange={(event) => setCost(event.target.value)}
          />
        </label>
        <Button
          disabled={match.active.primary || !cost}
          onClick={() =>
            onAction({ type: "primary", kind: primaryKind, cost: Number(cost) })
          }
        >
          Record primary action
        </Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "dash" })}
        >
          Dash · +2 TL
        </Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "energize" })}
        >
          Energize · +2 TL, +1 Energy
        </Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "rescue" })}
        >
          Rescue Garrison · +2 TL, +2 VP
        </Button>
      </div>
      <div className="match-extra-actions">
        <label>
          Additional TL cost
          <input
            className="text-input"
            type="number"
            min={0}
            max={100}
            value={extra}
            onChange={(event) => setExtra(event.target.value)}
          />
        </label>
        <Button
          onClick={() => onAction({ type: "cost", amount: Number(extra) })}
        >
          Pay extra TL
        </Button>
        <Button
          variant="primary"
          disabled={!match.active.primary}
          onClick={() => onAction({ type: "finishActivation" })}
        >
          End activation
          <Check size={15} />
        </Button>
      </div>
      <details className="battle-inline-help">
        <summary>Action costs & timing</summary>
        <p>Pay TL when declaring each action. Enter the actual cost after modifiers;
          weapon costs are read from the card image, never inferred.</p>
        <p>Quick buttons use the core 2-TL cost. Use actual-cost fields for modified
          primary actions and resolve additional effects manually. A 0-TL action is
          additional, not the required primary action. Check Objective control when
          ending the activation.</p>
      </details>
    </section>
  );
}
function PhaseDialog({
  match,
  onClose,
  onConfirm,
}: {
  match: Match;
  onClose: () => void;
  onConfirm: (action: MatchAction) => void;
}) {
  const [me, setMe] = useState(0),
    [opponent, setOpponent] = useState(0),
    [last, setLast] = useState(match.lastActor ?? "");
  return (
    <Dialog
      title={
        match.phase === match.phases
          ? "Finish this match?"
          : "Resolve phase-end Objectives"
      }
      onClose={onClose}
    >
      <p className="dialog-copy">
        Resolve the scenario’s Objectives and goals before continuing. Enter
        only VP not already recorded. Timeline tokens, HP, Energy, and Upgrades
        are preserved.
      </p>
      {!match.units.some((unit) => unit.side === "opponent") && (
        <p className="match-caution">
          Opponent tokens are untracked: confirm that their remaining
          activations in this phase have also been resolved.
        </p>
      )}
      <div className="match-setup-fields">
        <label>
          Your additional phase-end VP
          <input
            className="text-input"
            type="number"
            min={0}
            max={9999}
            value={me}
            onChange={(event) => setMe(event.target.valueAsNumber)}
          />
        </label>
        <label>
          Opponent additional phase-end VP
          <input
            className="text-input"
            type="number"
            min={0}
            max={9999}
            value={opponent}
            onChange={(event) => setOpponent(event.target.valueAsNumber)}
          />
        </label>
        <label>
          Last player to act
          <select
            className="text-input"
            value={last}
            onChange={(event) => setLast(event.target.value)}
          >
            <option value="">Not recorded</option>
            <option value="me">You</option>
            <option value="opponent">Opponent</option>
          </select>
        </label>
      </div>
      <p>
        Tied final scores are won by the last player to act.{" "}
        {match.phase === 1 && match.phases > 1
          ? "Draw three new tactics cards when beginning phase 2."
          : ""}
      </p>
      <div className="match-toolbar">
        <Button
          variant="primary"
          onClick={() =>
            onConfirm({
              type: "endPhase",
              me,
              opponent,
              lastActor: last ? (last as Side) : null,
            })
          }
        >
          {match.phase === match.phases ? "Finish match" : "Begin next phase"}
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
export function BattleStatus({
  match,
  canUndo,
  onUndo,
  onScoring,
}: {
  match: Match;
  canUndo: boolean;
  onUndo: () => void;
  onScoring: () => void;
}) {
  const { modern } = useWorkspacePresentation();
  const scoreAction = match.finished ? "View final match score" : "Record victory points";
  const active = match.units.find((unit) => unit.id === match.active?.unitId);
  const nextSide = actingSide(match);
  const result = matchResult(match);
  const resultText = result === "unresolved" ? "Tie · last player not recorded"
    : result === "me" ? "You win" : "Opponent wins";
  const turn = match.closedAt ? `${resultText} · closed, read-only`
    : match.finished ? `${resultText} · match finished`
    : active ? `${sideName(active.side)} activating · ${active.name}`
    : dueUnits(match).length ? nextSide ? `${sideName(nextSide)} to activate` : "Opening tie · choose first player"
    : "No tokens here · advance Timeline";
  return (
    <section className="battle-status" aria-label="Live match summary">
      <button type="button" className="battle-status-score" onClick={onScoring}
        aria-label={modern ? undefined : scoreAction}>
        <span className="me"><small>You</small><strong>{match.scores.me}</strong></span>
        <span className="battle-score-divider">:</span>
        <span className="opponent"><small>Opponent</small><strong>{match.scores.opponent}</strong></span>
        {modern && <span className="sr-only"> {scoreAction}</span>}
      </button>
      <div className="battle-status-turn" aria-live="polite" aria-atomic="true">
        <span>Phase {match.phase}/{match.phases} <i /> Round {match.round}/10</span>
        <strong>{turn}</strong>
      </div>
      <Button variant="secondary" disabled={!canUndo || Boolean(match.closedAt)}
        aria-label="Undo last action" onClick={onUndo}>
        <RotateCcw size={17} /><span>Undo</span>
      </Button>
    </section>
  );
}

export function DeleteMatchDialog({ match, onClose, onDelete }: {
  match: Match;
  onClose: () => void;
  onDelete: () => void;
}) {
  return <Dialog title="Delete this match?" onClose={onClose}>
    <p className="dialog-copy">
      Delete “{match.name}” from this browser, including its score,
      Timeline, notes and Undo history. This cannot be undone.
      Your saved squads and tactics decks will remain in My archive.
    </p>
    <div className="match-toolbar">
      <Button onClick={() => downloadJson(matchFile(match), "hangar-match-before-delete.json")}>
        <Download size={15} />Export before deleting
      </Button>
      <Button variant="danger" onClick={onDelete}><Trash2 size={15} />Delete match permanently</Button>
      <Button onClick={onClose}>Cancel</Button>
    </div>
  </Dialog>;
}

export default function BattleCompanion({
  builds,
  cards,
  preferredSquadId,
  onDetails,
}: {
  builds: Build[];
  cards: Card[];
  preferredSquadId?: string;
  onDetails: (card: Card) => void;
}) {
  const saved = useMatch();
  const compactTimeline = useMediaQuery("(max-width: 700px)");
  const [fullTimeline, setFullTimeline] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [quickScoreOpen, setQuickScoreOpen] = useState(false);
  const [showSetup, setShowSetup] = useState(Boolean(preferredSquadId)),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState<Match | null>(null),
    [phaseDialog, setPhaseDialog] = useState(false),
    [defeat, setDefeat] = useState<MatchUnit | null>(null),
    [reset, setReset] = useState(false),
    [restartDialog, setRestartDialog] = useState(false),
    [closeDialog, setCloseDialog] = useState(false),
    [deleteDialog, setDeleteDialog] = useState(false),
    [closingActor, setClosingActor] = useState<Side | null>(null),
    [notice, setNotice] = useState("");
  const [scoreSide, setScoreSide] = useState<Side>("me"),
    [amount, setAmount] = useState("1"),
    [reason, setReason] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [scoringOpen, setScoringOpen] = useState(false);
  const scoringPanel = useRef<HTMLDetailsElement>(null);
  const timelinePanel = useRef<HTMLElement>(null);
  const match = saved.match;
  useEffect(() => { setFullTimeline(false); setScoringOpen(false); setQuickScoreOpen(false); }, [match?.id]);
  function deleteStoredMatch(id: string) {
    if (!safe(() => saved.deleteMatch(id))) return false;
    if (id === match?.id) {
      setPending(null);
      setShowSetup(false);
      setScoringOpen(false);
    }
    setNotice("Match deleted from this browser. Other matches, squads and decks are kept.");
    return true;
  }
  const nextUnit = match && !match.active && !match.finished
    ? dueUnits(match).find((unit) => !startIssue(match, unit))
    : undefined;
  function revealScoring() {
    setQuickScoreOpen(true);
  }
  function safe(work: () => void): boolean {
    setNotice("");
    try {
      work();
      setMessage("");
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The match action could not be completed.",
      );
      return false;
    }
  }
  function act(action: MatchAction) {
    safe(() => saved.act(action));
  }
  function begin(candidate: Match) {
    if (match) setPending(candidate);
    else if (safe(() => saved.start(candidate))) setShowSetup(false);
  }
  async function importFile(file?: File) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage("Match file too large: maximum 2 MB.");
      return;
    }
    try {
      begin(parseMatchFile(await file.text()));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to read match file.",
      );
    }
  }
  return (
    <div className="battle-workspace">
      <SectionHeading eyebrow="TABLETOP / LIVE PLAY" title="BATTLE COMPANION">
        <div className="match-heading-actions">
        <Button disabled={!saved.ready || saved.blocked} onClick={() => setHistoryOpen(true)}>Match history ({saved.history.length})</Button>
        <details className="match-options" onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector<HTMLElement>("summary")?.focus();
          }
        }}>
          <summary><SlidersHorizontal size={16} /> Match options <ChevronDown size={15} /></summary>
          <div className="match-options-content" onClick={(event) => {
            if (!(event.target instanceof Element) || !event.target.closest("button")) return;
            const menu = event.currentTarget.closest("details");
            if (menu) {
              menu.open = false;
              menu.querySelector<HTMLElement>("summary")?.focus();
            }
          }}>
        <div className="match-toolbar">
          <Button
            disabled={!saved.ready || saved.blocked}
            onClick={() => {
              setShowSetup(true);
              setMessage("");
              setNotice("");
            }}
          >
            <Plus size={16} />
            New match
          </Button>
          <Button
            disabled={!saved.ready || saved.blocked}
            onClick={() => input.current?.click()}
          >
            <Upload size={15} />
            Import match
          </Button>
          {match && (
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match.json")
              }
            >
              <Download size={15} />
              Export match
            </Button>
          )}
        </div>
            {match && (
          <div className="match-lifecycle" aria-label="Match controls">
            <Button
              variant="primary"
              onClick={() => {
                if (safe(saved.saveCurrent))
                  setNotice(
                    "Match saved locally. You can leave this page and resume it from Battle Companion.",
                  );
              }}
            >
              <Save size={15} />
              Save match
            </Button>
            <Button onClick={() => setRestartDialog(true)}>
              <RotateCcw size={15} />
              Reset match
            </Button>
            <Button
              variant="danger"
              disabled={Boolean(match.closedAt)}
              onClick={() => {
                setClosingActor(match.lastActor);
                setCloseDialog(true);
              }}
            >
              <Flag size={15} />
              Close match
            </Button>
            <Button variant="danger" onClick={() => setDeleteDialog(true)}>
              <Trash2 size={15} />Delete match
            </Button>
            <small>
              Changes are also saved automatically. Export match creates a
              separate file backup.
            </small>
          </div>
            )}
          </div>
        </details>
        </div>
      </SectionHeading>
      {(!match || showSetup) && <p className="page-intro">
        Choose your squads and keep the next activation, Timeline and score within reach.
      </p>}
      {message && (
        <div className="storage-alert" role="alert">
          {message}
        </div>
      )}
      {notice && (
        <p className="save-feedback" role="status">
          {notice}
        </p>
      )}
      {saved.error && (
        <div className="storage-alert" role="alert">
          <p>{saved.error}</p>
          {saved.blocked && (
            <div className="match-toolbar">
              <Button onClick={saved.recover}>
                Export original match data
              </Button>
              <Button onClick={() => setReset(true)}>
                Reset match storage
              </Button>
            </div>
          )}
        </div>
      )}
      {!saved.ready ? (
        <p>Loading saved match…</p>
      ) : saved.blocked ? null : showSetup || !match ? (
        <MatchSetup
          key={showSetup ? "new" : "initial"}
          builds={builds}
          cards={cards}
          preferredSquadId={preferredSquadId}
          onStart={begin}
          onCancel={match ? () => setShowSetup(false) : undefined}
        />
      ) : (
        <>
          <section className="battle-heading">
            <div>
              <span className="eyebrow">
                {match.closedAt
                  ? "MATCH CLOSED"
                  : match.finished
                    ? "MATCH FINISHED"
                    : "MATCH IN PROGRESS"}
              </span>
              <h2>{match.name}</h2>
              <p>
                {match.scenario || "Scenario goals scored manually"} ·{" "}
                {match.squadName}
                {match.opponentSquadName
                  ? ` vs ${match.opponentSquadName}`
                  : ""}
              </p>
            </div>
          </section>
          {match.closedAt && (
            <p className="match-caution">
              This match is permanently closed. The result is saved and
              read-only; Undo is unavailable. Export it for your records, or
              Reset match to start a new game with the same setup.
            </p>
          )}
          {!match.units.some((unit) => unit.side === "opponent") && (
            <div className="match-caution">
              <p>
                Opponent tokens are not tracked. You are viewing your Timeline
                only; record enemy turns and VP manually. Complete turn order
                cannot be checked.
              </p>
              <Button
                disabled={match.finished || Boolean(match.active)}
                onClick={() => act({ type: "opponentActed" })}
              >
                Record opponent activation
              </Button>
            </div>
          )}
          <BattleStatus match={match} canUndo={saved.canUndo} onUndo={() => safe(saved.undo)} onScoring={revealScoring} />
          {!match.finished && !match.active && (
            <section className="battle-next-action" aria-label="Next activation">
              <div>
                <span className="eyebrow">NEXT ACTION</span>
                <h2>{nextUnit ? nextUnit.name : dueUnits(match).length ? actingSide(match) ? "Review the next token" : "Resolve the opening tie" : "Advance the Timeline"}</h2>
                <p>{nextUnit ? `${sideName(nextUnit.side)} · ${nextUnit.deployed ? "On the battlefield" : "In Reserve"} · ${nextUnit.hp} HP`
                  : dueUnits(match).length ? startIssue(match, dueUnits(match)[0])
                  : "Use Next occupied round, or end the phase when all activations are resolved."}</p>
              </div>
              {nextUnit && <Button variant="primary" onClick={() => act({type:"start", unitId:nextUnit.id})}>
                {nextUnit.deployed ? "Activate" : "Deploy & activate"}<ChevronRight size={16} />
              </Button>}
            </section>
          )}
          <ActivationPanel match={match} onAction={act} />
          <ActiveUnitControls match={match} onAction={act} onDefeat={setDefeat} />
          <section
            ref={timelinePanel}
            className="match-timeline-section"
            aria-label="Timeline track"
          >
            <div className="match-section-heading">
              <div>
                <span className="eyebrow">PHASE {match.phase} / TIMELINE</span>
                <h2>
                  {match.closedAt
                    ? "Match closed"
                    : match.finished
                      ? "Match finished"
                      : match.active
                        ? "Activation in progress"
                        : dueUnits(match).length
                          ? actingSide(match)
                            ? `${sideName(actingSide(match)!)} to activate`
                            : "Opening tie — resolve the die roll"
                          : "No tokens in this round"}
                </h2>
              </div>
              <div className="match-toolbar">
                <Button
                  disabled={
                    match.finished ||
                    Boolean(match.active) ||
                    Boolean(dueUnits(match).length) ||
                    !match.units.some(
                      (unit) =>
                        unit.nextTick > currentTick(match) &&
                        unit.nextTick <= phaseEndTick(match),
                    )
                  }
                  onClick={() => act({ type: "advanceRound" })}
                >
                  Next occupied round
                  <ChevronRight size={15} />
                </Button>
                <Button
                  disabled={!canEndPhase(match)}
                  onClick={() => setPhaseDialog(true)}
                >
                  <Flag size={15} />
                  {match.phase === match.phases ? "Finish match" : "End phase"}
                </Button>
              </div>
            </div>
            {!match.activationCount && (
              <label className="match-first-player">
                Opening tie roll winner
                <select
                  className="text-input"
                  disabled={match.finished}
                  value={match.firstPlayer ?? ""}
                  onChange={(event) =>
                    act({
                      type: "firstPlayer",
                      side: event.target.value
                        ? (event.target.value as Side)
                        : null,
                    })
                  }
                >
                  <option value="">Not yet resolved / no tie</option>
                  <option value="me">You</option>
                  <option value="opponent">Opponent</option>
                </select>
              </label>
            )}
            {compactTimeline && !fullTimeline && <CompactTimeline match={match} onShowFull={() => setFullTimeline(true)}
              onDetails={(id) => { const card = cards.find(item => item.id === id); if (card) onDetails(card); }} />}
            {(!compactTimeline || fullTimeline) && <div
              className="timeline-scroll"
              role="region"
              aria-label="Ten Timeline rounds"
              tabIndex={0}
            >
              <div className="match-timeline">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((round) => (
                  <div
                    className={`timeline-space ${round === match.round ? "is-current" : ""}`}
                    key={round}
                  >
                    <strong>TL {round}</strong>
                    {(["me", "opponent"] as const).map((side) => (
                      <div className={`timeline-lane ${side}`} key={side}>
                        <span>{side === "me" ? "YOU" : "OPP"}</span>
                        {match.units
                          .filter(
                            (unit) =>
                              unit.side === side &&
                              unit.nextTick === (match.phase - 1) * 10 + round,
                          )
                          .sort((a, b) => a.order - b.order)
                          .map((unit, index) => (
                            <span
                              className={`timeline-token ${match.active?.unitId === unit.id ? "is-active" : ""}`}
                              title={unit.name}
                              key={unit.id}
                            >
                              {index + 1}. {unit.code ?? unit.name}
                              <small>{unit.name}</small>
                            </span>
                          ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>}
            {compactTimeline && fullTimeline && <Button onClick={() => setFullTimeline(false)}>Show compact Timeline</Button>}
            <details className="battle-inline-help"><summary>How Timeline order works</summary>
            <p className="match-timeline-hint">
              Top token acts first. When both players have tokens here,
              alternate; the most recent player acts last. TL costs wrap past 10
              into the next phase; tokens are not reset at phase end.
            </p>
            </details>
            {!!match.units.filter(
              (unit) => positionAt(unit.nextTick).phase > match.phase,
            ).length && (
              <div className="timeline-future">
                <strong>Queued for later</strong>
                {match.units
                  .filter(
                    (unit) => positionAt(unit.nextTick).phase > match.phase,
                  )
                  .map((unit) => (
                    <span key={unit.id}>
                      {sideName(unit.side)} · {unit.name} → P
                      {positionAt(unit.nextTick).phase} / TL{" "}
                      {positionAt(unit.nextTick).round}
                    </span>
                  ))}
              </div>
            )}
          </section>
          <details ref={scoringPanel} className="battle-score-tools" open={scoringOpen}
            onToggle={(event) => setScoringOpen(event.currentTarget.open)}>
            <summary><Trophy size={18} /><span>{match.finished ? "Match result & score" : "Record victory points"}</span>
              <strong>{match.scores.me} — {match.scores.opponent}</strong><ChevronDown size={18} /></summary>
          <div
            className="match-scoreboard"
            aria-label="Victory point scoreboard"
          >
            {(["me", "opponent"] as const).map((side) => (
              <section className={`match-score ${side}`} key={side}>
                <span className="eyebrow">
                  {side === "me" ? "YOUR" : "OPPONENT"} VICTORY POINTS
                </span>
                <strong aria-label={`${sideName(side)} victory points`}>
                  {match.scores[side]}
                </strong>
                <Button
                  disabled={match.finished}
                  onClick={() =>
                    act({
                      type: "score",
                      side,
                      amount: 2,
                      reason: "Enemy Garrison defeated",
                    })
                  }
                >
                  Garrison defeated · +2 VP
                </Button>
              </section>
            ))}
            <section className="match-score-entry">
              <h3>
                <Trophy size={17} />
                {match.finished
                  ? matchResult(match) === "unresolved"
                    ? "Tie: last player to act not recorded"
                    : `${sideName(matchResult(match) as Side)} win${matchResult(match) === "me" ? "" : "s"}`
                  : "Record Objective / other VP"}
              </h3>
              {match.finished ? (
                <p>
                  Highest VP wins; ties go to the last player to act.{" "}
                  {match.closedAt
                    ? "This result is closed and read-only."
                    : "Use Undo to correct the final phase, or Close match to lock the result."}
                </p>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    act({
                      type: "score",
                      side: scoreSide,
                      amount: Number(amount),
                      reason:
                        reason || "Scenario Objective / manual correction",
                    });
                  }}
                >
                  <label>
                    Scoring player
                    <select
                      className="text-input"
                      value={scoreSide}
                      onChange={(event) =>
                        setScoreSide(event.target.value as Side)
                      }
                    >
                      <option value="me">You</option>
                      <option value="opponent">Opponent</option>
                    </select>
                  </label>
                  <label>
                    VP change
                    <input
                      className="text-input"
                      type="number"
                      min={-9999}
                      max={9999}
                      required
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                    />
                  </label>
                  <label>
                    Reason
                    <input
                      className="text-input"
                      maxLength={200}
                      value={reason}
                      placeholder="Objective, goal, correction…"
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>
                  <Button type="submit" variant="primary">
                    Record VP
                  </Button>
                </form>
              )}
            </section>
          </div>
            <Button variant="ghost" onClick={() => {
              setScoringOpen(false);
              timelinePanel.current?.scrollIntoView({ block: "start" });
            }}>Back to Timeline</Button>
          </details>
          <div className="match-rosters">
            {(["me", "opponent"] as const).map((side) => {
              const units = match.units.filter((unit) => unit.side === side);
              return units.length ? (
                <section
                  key={side}
                  aria-label={`${sideName(side)} unit roster`}
                >
                  <div className="match-section-heading">
                    <h2>{side === "me" ? "Your squad" : "Opponent squad"}</h2>
                    <span className="badge">{units.length} TOKENS</span>
                  </div>
                  <div className="match-unit-grid">
                    {units.map((unit) => (
                      <MatchUnitCard
                        key={unit.id}
                        unit={unit}
                        match={match}
                        card={cards.find((card) => card.id === unit.cardId)}
                        onAction={act}
                        onDefeat={setDefeat}
                        onDetails={onDetails}
                      />
                    ))}
                  </div>
                </section>
              ) : null;
            })}
          </div>
          <div className="match-bottom-grid">
            <section className="match-deck">
              <h2>Tactics used</h2>
              {match.deckName ? (
                <>
                  <p>
                    {match.deckName} ·{" "}
                    {match.tactics
                      .filter((card) => card.used)
                      .reduce((sum, card) => sum + card.quantity, 0)}{" "}
                    /{" "}
                    {match.tactics.reduce(
                      (sum, card) => sum + card.quantity,
                      0,
                    )}{" "}
                    marked used
                  </p>
                  <div className="match-tactics-list">
                    {match.tactics.map((card) => (
                      <div key={card.cardId}>
                        <label>
                          <input
                            type="checkbox"
                            disabled={match.finished}
                            checked={card.used}
                            onChange={() =>
                              act({ type: "tactic", cardId: card.cardId })
                            }
                          />
                          <span>
                            {card.name}
                            <small>
                              {card.code ?? card.cardId}
                              {card.quantity > 1
                                ? ` · quantity ${card.quantity}`
                                : ""}
                            </small>
                          </span>
                        </label>
                        {cards.find((item) => item.id === card.cardId) && (
                          <button
                            className="text-link"
                            type="button"
                            onClick={() =>
                              onDetails(
                                cards.find((item) => item.id === card.cardId)!,
                              )
                            }
                          >
                            Details
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p>
                    Draw three cards at setup and three at the end of phase 1.
                    This checklist records use, not a shuffled deck or hand.
                    Resolve timing and card effects at the table.
                  </p>
                </>
              ) : (
                <p>
                  No tactics deck attached to this match. You can still track
                  the game; select a linked deck during match setup to record
                  its use.
                </p>
              )}
              <label>
                Battle notes
                <textarea
                  className="text-input"
                  disabled={Boolean(match.closedAt)}
                  maxLength={10000}
                  rows={4}
                  value={match.notes}
                  onChange={(event) =>
                    act({ type: "notes", text: event.target.value })
                  }
                />
              </label>
            </section>
            <section className="match-log">
              <h2>Match log</h2>
              <p>
                Latest 80 entries.{" "}
                {match.closedAt
                  ? "The closed result is read-only."
                  : "Undo restores the complete previous state, including VP and Timeline (up to 20 actions)."}
              </p>
              <ol>
                {[...match.log].reverse().map((entry) => (
                  <li key={entry.id}>
                    <time dateTime={entry.at}>
                      {new Date(entry.at).toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                    <span>{entry.message}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <details className="match-rule-reference">
            <summary>Rules reference & manual decisions</summary>
            <p>
              Core Rulebook v1.0, September 14, 2026: pp. 9–14 (Timeline,
              stacks, Reserve, primary actions); pp. 28–29 (defeat); pp. 33–37
              (statuses, Energy, Upgrades, Shields); pp. 43–45 (VP, Garrisons,
              Objectives, tied scores).
            </p>
            <p>
              Defeat: award the defeated unit’s VP to the other player, move its
              token +2 TL, reset HP and statuses, return it to Reserve, and keep
              Energy/Upgrades. It redeploys on its next activation. Shield
              Upgrades reactivate at the start of an activation. HP controls
              record final damage; combat dice, range, terrain, effect timing,
              setup abilities, Carrier exceptions, and scenario-specific scoring
              are resolved by players. Use manual TL and score corrections when
              a card or scenario changes a core rule.
            </p>
            <p>
              Live match data is a saved snapshot, independent of builder edits.
              Missing source HP/VP/TL blocks setup instead of becoming zero.
              Export your match separately from your build archive.
            </p>
          </details>
        </>
      )}
      <input
        className="sr-only"
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Import match JSON"
        onChange={(event) => {
          void importFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {pending && (
        <Dialog
          title="Open this match?"
          onClose={() => setPending(null)}
        >
          <p className="dialog-copy">
            Start “{pending.name}” with {pending.units.length} unit tokens? The
            current match remains available in Match history with its own Undo history.{" "}
            {pending.closedAt && "This imported result is closed and read-only."}
          </p>
          <div className="match-toolbar">
            {match && (
              <Button
                onClick={() =>
                  downloadJson(matchFile(match), "hangar-match.json")
                }
              >
                Export current match
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => {
                if (safe(() => saved.start(pending))) {
                  setPending(null);
                  setShowSetup(false);
                }
              }}
            >
              Start this match
            </Button>
            <Button onClick={() => setPending(null)}>Cancel</Button>
          </div>
        </Dialog>
      )}
      {phaseDialog && match && (
        <PhaseDialog
          match={match}
          onClose={() => setPhaseDialog(false)}
          onConfirm={(action) => {
            if (safe(() => saved.act(action))) setPhaseDialog(false);
          }}
        />
      )}
      {defeat && match && (
        <Dialog
          title={`Confirm defeat of ${defeat.name}?`}
          onClose={() => setDefeat(null)}
        >
          <p className="dialog-copy">
            {sideName(defeat.side === "me" ? "opponent" : "me")} gains{" "}
            {defeat.vp} VP. The unit receives +2 TL, returns to Reserve with
            full HP and no statuses, and keeps Energy and Upgrades. If a card
            changes these rules, apply corrections afterwards.
          </p>
          <div className="match-toolbar">
            <Button
              variant="danger"
              onClick={() => {
                if (
                  safe(() => saved.act({ type: "defeat", unitId: defeat.id }))
                )
                  setDefeat(null);
              }}
            >
              Confirm defeat
            </Button>
            <Button onClick={() => setDefeat(null)}>Cancel</Button>
          </div>
        </Dialog>
      )}
      {quickScoreOpen && match && <QuickScoreDialog match={match}
        onClose={() => setQuickScoreOpen(false)}
        onRecord={(side, amount, reason) => {
          if (!safe(() => saved.act({ type: "score", side, amount, reason }))) return false;
          setNotice(`${amount > 0 ? "+" : ""}${amount} VP · ${sideName(side)} · ${reason}. Use Undo to correct this entry.`);
          return true;
        }} />}
      {historyOpen && <MatchHistory matches={saved.history} activeId={match?.id}
        onClose={() => setHistoryOpen(false)} onDelete={deleteStoredMatch}
        onResume={(id) => {
          if (!safe(() => saved.resume(id))) return false;
          setShowSetup(false); setPending(null); setNotice("Saved match opened."); return true;
        }} />}
      {reset && (
        <Dialog title="Reset saved match data?" onClose={() => setReset(false)}>
          <p className="dialog-copy">
            Export the unreadable original first. This removes ALL saved matches
            and their Undo histories from the active storage. Squads and decks are preserved.
          </p>
          <div className="match-toolbar">
            <Button onClick={saved.recover}>Export original match data</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (safe(saved.clearStorage)) setReset(false);
              }}
            >
              Reset match storage
            </Button>
            <Button onClick={() => setReset(false)}>Cancel</Button>
          </div>
        </Dialog>
      )}
      {restartDialog && match && (
        <Dialog
          title="Reset this match?"
          onClose={() => setRestartDialog(false)}
        >
          <p className="dialog-copy">
            Start a fresh game using the same saved squads, tactics deck,
            scenario and number of phases. Reset VP to zero, phase/round to 1,
            all tokens to starting TL, HP to maximum and units to Reserve.
            Energy, Upgrades, statuses, used tactics, notes and the action log
            are cleared; the opening tie roll must be resolved again.
          </p>
          <p>
            The squad/deck snapshots are kept even if the catalog has changed.
            The previous match remains available in Match history.
          </p>
          <div className="match-toolbar">
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match-before-reset.json")
              }
            >
              Export before reset
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (safe(saved.restart)) {
                  setRestartDialog(false);
                  setShowSetup(false);
                  setNotice(
                    "Match reset. The same squads, deck and scenario are ready for a new game.",
                  );
                }
              }}
            >
              Reset match
            </Button>
            <Button onClick={() => setRestartDialog(false)}>Cancel</Button>
          </div>
        </Dialog>
      )}
      {deleteDialog && match && (
        <DeleteMatchDialog match={match} onClose={() => setDeleteDialog(false)}
            onDelete={() => {
              if (deleteStoredMatch(match.id)) {
                setDeleteDialog(false);
                setPending(null);
                setShowSetup(false);
                setScoringOpen(false);
                setNotice("Match deleted from this browser. Choose a squad to start a new one.");
              }
            }} />
      )}
      {closeDialog && match && (
        <Dialog
          title="Close this match permanently?"
          onClose={() => setCloseDialog(false)}
        >
          <p className="dialog-copy">
            Lock the current score: you {match.scores.me} VP, opponent{" "}
            {match.scores.opponent} VP. Record any unscored Objectives before
            closing. An unfinished activation is ended without adding points or
            TL costs.
          </p>
          <label className="field-label">
            Last player to act
            <select
              className="text-input"
              value={closingActor ?? ""}
              onChange={(event) =>
                setClosingActor(
                  event.target.value ? (event.target.value as Side) : null,
                )
              }
            >
              <option value="">Not recorded</option>
              <option value="me">You</option>
              <option value="opponent">Opponent</option>
            </select>
          </label>
          <p>
            The closed result remains saved and exportable, but gameplay, notes
            and Undo are disabled. Reset match starts a new game with the same
            setup.
          </p>
          <div className="match-toolbar">
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match-before-close.json")
              }
            >
              Export before closing
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (safe(() => saved.close(closingActor))) {
                  setCloseDialog(false);
                  setNotice(
                    "Match closed permanently. The result is saved locally and read-only.",
                  );
                }
              }}
            >
              Close match permanently
            </Button>
            <Button onClick={() => setCloseDialog(false)}>Cancel</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
