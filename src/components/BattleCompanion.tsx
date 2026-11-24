import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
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
  useLocale();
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
        <span className="eyebrow">{t("battlecompanion.prepare.the.table")}</span>
        <h2>{t("battlecompanion.start.a.battle")}</h2>
        <p>
          {t("battlecompanion.choose.your.saved.squad.the.companion.copies.its.hp")}</p>
      </div>
      {!squads.length ? (
        <p>
          {t("battlecompanion.create.a.squad.in")}{" "}
          <a className="text-link" href={href("squad")}>
            {t("builder.squad.tactics.builder")}</a>{" "}
          {t("battlecompanion.first")}</p>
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
            {t("battlecompanion.prepare")}{localize(tacticsCountForPhases(phases))} {t("battlecompanion.different.tactics.cards.for.this.match.length.3.per")}</p>
          <div className="match-setup-fields">
            <label>
              {t("battlecompanion.match.name")}<input
                className="text-input"
                value={name}
                maxLength={160}
                required
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              {t("battlecompanion.your.squad")}<select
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
              {t("battlecompanion.your.tactics.deck.optional")}<select
                className="text-input"
                value={deckId}
                onChange={(event) => setDeckId(event.target.value)}
              >
                <option value="">{t("battlecompanion.no.deck.selected")}</option>
                {decks.map((build) => (
                  <option value={build.id} key={build.id}>
                    {build.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("battlecompanion.opponent.squad.optional")}<select
                className="text-input"
                value={opponentId}
                onChange={(event) => setOpponentId(event.target.value)}
              >
                <option value="">{t("battlecompanion.track.opponent.vp.manually")}</option>
                {squads.map((build) => (
                  <option value={build.id} key={build.id}>
                    {build.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("battlecompanion.number.of.phases")}<input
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
              {t("battlecompanion.opening.tie.roll.winner")}<select
                className="text-input"
                value={first}
                onChange={(event) => setFirst(event.target.value)}
              >
                <option value="">{t("battlecompanion.resolve.at.the.table.if.tied")}</option>
                <option value="me">{t("battlecompanion.you")}</option>
                <option value="opponent">{t("battlecompanion.opponent")}</option>
              </select>
            </label>
          </div>
          <p>
            {t("battlecompanion.scenario")}{" "}
            <strong>
              {localize(squad?.scenario?.name || "Enter scenario goals at the table")}
            </strong>
            {t("battlecompanion.standard.game.two.phases.of.ten.rounds.each.player")}</p>
          {!opponent && (
            <p className="match-caution">
              {t("battlecompanion.without.opponent.tokens.this.tracks.your.timeline.only.record")}</p>
          )}
          <MatchSetupReview squad={squad} deck={deck} opponent={opponent} phases={phases} cards={cards} builds={builds}
            practiceConfirmed={practiceConfirmed} onPracticeChange={setPracticeConfirmed} />
          {!!issues.length && (
            <details className="match-rule-reference">
              <summary>{t("battlecompanion.composition.reminders")}{issues.length})</summary>
              <ul>
                {issues.map((issue, index) => (
                  <li
                    key={index}
                    className={issue.severity === "error" ? "error-text" : ""}
                  >
                    {localizeNotice(issue.message)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {error && (
            <p role="alert" className="error-text">
              {localizeNotice(error)}
            </p>
          )}
          <div className="match-toolbar">
            <Button
              type="submit"
              variant="primary"
              disabled={!squad || !canCreateDeck(squad, cards) || !review.validPhases || review.mismatchedDeck || (review.needsPracticeConfirmation && !practiceConfirmed)}
            >
              <Swords size={16} />
              {t("battlecompanion.start.match")}</Button>
            {onCancel && (
              <Button onClick={onCancel}>{t("battlecompanion.return.to.current.match")}</Button>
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
  useLocale();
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
    <section className="match-activation" aria-label={t("battlecompanion.current.activation")}>
      <span className="eyebrow">
        {localize(sideName(unit.side).toUpperCase())} {t("battlecompanion.activating")}</span>
      <h2>{unit.name}</h2>
      <div className="activation-vitals">
        <span><strong>{localize(unit.hp)}/{localize(unit.maxHp)}</strong> {t("battlecompanion.hp")}</span>
        <span><strong>{localize(unit.energy)}</strong> {t("battlecompanion.energy")}</span>
        <span><strong>{localize(match.active.spent)}</strong> {t("battlecompanion.tl.paid")}</span>
      </div>
      <div className="activation-summary">
        <span>{localize(match.active.spent)} {t("battlecompanion.tl.paid.this.activation")}</span>
        <span>
          {localize(match.active.primary
            ? "Primary action recorded"
            : "One primary action required")}
        </span>
      </div>
      <div className="match-primary-actions">
        <label>
          {t("battlecompanion.primary.action")}<select
            className="text-input"
            value={primaryKind}
            onChange={(event) =>
              setPrimaryKind(event.target.value as typeof primaryKind)
            }
          >
            <option value="attack">{t("attacklab.attack")}</option>
            <option value="dash">{t("battlecompanion.dash")}</option>
            <option value="energize">{t("battlecompanion.energize")}</option>
            <option value="rescue">{t("battlecompanion.rescue.garrison")}</option>
          </select>
        </label>
        <label>
          {t("battlecompanion.actual.primary.tl.cost")}<input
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
          {t("battlecompanion.record.primary.action")}</Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "dash" })}
        >
          {t("battlecompanion.dash.2.tl")}</Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "energize" })}
        >
          {t("battlecompanion.energize.2.tl.1.energy")}</Button>
        <Button
          disabled={match.active.primary}
          onClick={() => onAction({ type: "primary", kind: "rescue" })}
        >
          {t("battlecompanion.rescue.garrison.2.tl.2.vp")}</Button>
      </div>
      <div className="match-extra-actions">
        <label>
          {t("battlecompanion.additional.tl.cost")}<input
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
          {t("battlecompanion.pay.extra.tl")}</Button>
        <Button
          variant="primary"
          disabled={!match.active.primary}
          onClick={() => onAction({ type: "finishActivation" })}
        >
          {t("battlecompanion.end.activation")}<Check size={15} />
        </Button>
      </div>
      <details className="battle-inline-help">
        <summary>{t("battlecompanion.action.costs.timing")}</summary>
        <p>{t("battlecompanion.pay.tl.when.declaring.each.action.enter.the.actual")}</p>
        <p>{t("battlecompanion.quick.buttons.use.the.core.2.tl.cost.use")}</p>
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
  useLocale();
  const [me, setMe] = useState(0),
    [opponent, setOpponent] = useState(0),
    [last, setLast] = useState(match.lastActor ?? "");
  return (
    <Dialog
      title={
        localize(match.phase === match.phases
          ? "Finish this match?"
          : "Resolve phase-end Objectives")
      }
      onClose={onClose}
    >
      <p className="dialog-copy">
        {t("battlecompanion.resolve.the.scenario.s.objectives.and.goals.before.continuing")}</p>
      {!match.units.some((unit) => unit.side === "opponent") && (
        <p className="match-caution">
          {t("battlecompanion.opponent.tokens.are.untracked.confirm.that.their.remaining.activations")}</p>
      )}
      <div className="match-setup-fields">
        <label>
          {t("battlecompanion.your.additional.phase.end.vp")}<input
            className="text-input"
            type="number"
            min={0}
            max={9999}
            value={me}
            onChange={(event) => setMe(event.target.valueAsNumber)}
          />
        </label>
        <label>
          {t("battlecompanion.opponent.additional.phase.end.vp")}<input
            className="text-input"
            type="number"
            min={0}
            max={9999}
            value={opponent}
            onChange={(event) => setOpponent(event.target.valueAsNumber)}
          />
        </label>
        <label>
          {t("battlecompanion.last.player.to.act")}<select
            className="text-input"
            value={last}
            onChange={(event) => setLast(event.target.value)}
          >
            <option value="">{t("battlecompanion.not.recorded")}</option>
            <option value="me">{t("battlecompanion.you")}</option>
            <option value="opponent">{t("battlecompanion.opponent")}</option>
          </select>
        </label>
      </div>
      <p>
        {t("battlecompanion.tied.final.scores.are.won.by.the.last.player")}{" "}
        {localize(match.phase === 1 && match.phases > 1
          ? "Draw three new tactics cards when beginning phase 2."
          : "")}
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
          {localize(match.phase === match.phases ? "Finish match" : "Begin next phase")}
        </Button>
        <Button onClick={onClose}>{t("admin.cancel")}</Button>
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
  useLocale();
  const { modern } = useWorkspacePresentation();
  const scoreAction = match.finished ? "View final match score" : "Record victory points";
  const active = match.units.find((unit) => unit.id === match.active?.unitId);
  const nextSide = actingSide(match);
  const result = matchResult(match);
  const resultText = result === "unresolved" ? "Tie · last player not recorded"
    : result === "me" ? "You win" : "Opponent wins";
  const turn = match.closedAt ? t("battlecompanion.p0.closed.read.only", { p0: resultText })
    : match.finished ? t("battlecompanion.p0.match.finished", { p0: resultText })
    : active ? t("battlecompanion.p0.activating.p1", { p0: localize(sideName(active.side)), p1: active.name })
    : dueUnits(match).length ? nextSide ? t("battlecompanion.p0.to.activate", { p0: sideName(nextSide) }) : "Opening tie · choose first player"
    : "No tokens here · advance Timeline";
  return (
    <section className="battle-status" aria-label={t("battlecompanion.live.match.summary")}>
      <button type="button" className="battle-status-score" onClick={onScoring}
        aria-label={localize(modern ? undefined : scoreAction)}>
        <span className="me"><small>{t("battlecompanion.you")}</small><strong>{localize(match.scores.me)}</strong></span>
        <span className="battle-score-divider">:</span>
        <span className="opponent"><small>{t("battlecompanion.opponent")}</small><strong>{localize(match.scores.opponent)}</strong></span>
        {modern && <span className="sr-only"> {localize(scoreAction)}</span>}
      </button>
      <div className="battle-status-turn" aria-live="polite" aria-atomic="true">
        <span>{t("battlecompanion.phase")} {match.phase}/{match.phases} <i /> {t("battlecompanion.round")} {match.round}/10</span>
        <strong>{localize(turn)}</strong>
      </div>
      <Button variant="secondary" disabled={!canUndo || Boolean(match.closedAt)}
        aria-label={t("battlecompanion.undo.last.action")} onClick={onUndo}>
        <RotateCcw size={17} /><span>{t("battlecompanion.undo")}</span>
      </Button>
    </section>
  );
}

export function DeleteMatchDialog({ match, onClose, onDelete }: {
  match: Match;
  onClose: () => void;
  onDelete: () => void;
}) {
  useLocale();
  return <Dialog title={t("battlecompanion.delete.this.match")} onClose={onClose}>
    <p className="dialog-copy">
      {t("battlecompanion.delete")}{match.name}{t("battlecompanion.from.this.browser.including.its.score.timeline.notes.and")}</p>
    <div className="match-toolbar">
      <Button onClick={() => downloadJson(matchFile(match), "hangar-match-before-delete.json")}>
        <Download size={15} />{t("battlecompanion.export.before.deleting")}</Button>
      <Button variant="danger" onClick={onDelete}><Trash2 size={15} />{t("battlecompanion.delete.match.permanently")}</Button>
      <Button onClick={onClose}>{t("admin.cancel")}</Button>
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
  useLocale();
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
      <SectionHeading eyebrow={t("battlecompanion.tabletop.live.play")} title={t("battlecompanion.battle.companion")}>
        <div className="match-heading-actions">
        <Button disabled={!saved.ready || saved.blocked} onClick={() => setHistoryOpen(true)}>{t("battlecompanion.match.history")}{saved.history.length})</Button>
        <details className="match-options" onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.open = false;
            event.currentTarget.querySelector<HTMLElement>("summary")?.focus();
          }
        }}>
          <summary><SlidersHorizontal size={16} /> {t("battlecompanion.match.options")} <ChevronDown size={15} /></summary>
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
            {t("battlecompanion.new.match")}</Button>
          <Button
            disabled={!saved.ready || saved.blocked}
            onClick={() => input.current?.click()}
          >
            <Upload size={15} />
            {t("battlecompanion.import.match")}</Button>
          {match && (
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match.json")
              }
            >
              <Download size={15} />
              {t("battlecompanion.export.match")}</Button>
          )}
        </div>
            {match && (
          <div className="match-lifecycle" aria-label={t("battlecompanion.match.controls")}>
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
              {t("battlecompanion.save.match")}</Button>
            <Button onClick={() => setRestartDialog(true)}>
              <RotateCcw size={15} />
              {t("battlecompanion.reset.match")}</Button>
            <Button
              variant="danger"
              disabled={Boolean(match.closedAt)}
              onClick={() => {
                setClosingActor(match.lastActor);
                setCloseDialog(true);
              }}
            >
              <Flag size={15} />
              {t("battlecompanion.close.match")}</Button>
            <Button variant="danger" onClick={() => setDeleteDialog(true)}>
              <Trash2 size={15} />{t("battlecompanion.delete.match")}</Button>
            <small>
              {t("battlecompanion.changes.are.also.saved.automatically.export.match.creates.a")}</small>
          </div>
            )}
          </div>
        </details>
        </div>
      </SectionHeading>
      {(!match || showSetup) && <p className="page-intro">
        {t("battlecompanion.choose.your.squads.and.keep.the.next.activation.timeline")}</p>}
      {message && (
        <div className="storage-alert" role="alert">
          {localizeNotice(message)}
        </div>
      )}
      {notice && (
        <p className="save-feedback" role="status">
          {localize(notice)}
        </p>
      )}
      {saved.error && (
        <div className="storage-alert" role="alert">
          <p>{localizeNotice(saved.error)}</p>
          {saved.blocked && (
            <div className="match-toolbar">
              <Button onClick={saved.recover}>
                {t("battlecompanion.export.original.match.data")}</Button>
              <Button onClick={() => setReset(true)}>
                {t("battlecompanion.reset.match.storage")}</Button>
            </div>
          )}
        </div>
      )}
      {localize(!saved.ready ? (
        <p>{t("battlecompanion.loading.saved.match")}</p>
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
                {localize(match.closedAt
                  ? "MATCH CLOSED"
                  : match.finished
                    ? "MATCH FINISHED"
                    : "MATCH IN PROGRESS")}
              </span>
              <h2>{match.name}</h2>
              <p>
                {localize(match.scenario || "Scenario goals scored manually")} ·{" "}
                {localize(match.squadName)}
                {localize(match.opponentSquadName
                  ? ` vs ${match.opponentSquadName}`
                  : "")}
              </p>
            </div>
          </section>
          {match.closedAt && (
            <p className="match-caution">
              {t("battlecompanion.this.match.is.permanently.closed.the.result.is.saved")}</p>
          )}
          {!match.units.some((unit) => unit.side === "opponent") && (
            <div className="match-caution">
              <p>
                {t("battlecompanion.opponent.tokens.are.not.tracked.you.are.viewing.your")}</p>
              <Button
                disabled={match.finished || Boolean(match.active)}
                onClick={() => act({ type: "opponentActed" })}
              >
                {t("battlecompanion.record.opponent.activation")}</Button>
            </div>
          )}
          <BattleStatus match={match} canUndo={saved.canUndo} onUndo={() => safe(saved.undo)} onScoring={revealScoring} />
          {!match.finished && !match.active && (
            <section className="battle-next-action" aria-label={t("battlecompanion.next.activation")}>
              <div>
                <span className="eyebrow">{t("battlecompanion.next.action")}</span>
                <h2>{localize(nextUnit ? nextUnit.name : dueUnits(match).length ? actingSide(match) ? "Review the next token" : "Resolve the opening tie" : "Advance the Timeline")}</h2>
                <p>{localize(nextUnit ? t("battlecompanion.p0.p1.p2.hp", { p0: sideName(nextUnit.side), p1: nextUnit.deployed ? "On the battlefield" : "In Reserve", p2: nextUnit.hp })
                  : dueUnits(match).length ? startIssue(match, dueUnits(match)[0])
                  : "Use Next occupied round, or end the phase when all activations are resolved.")}</p>
              </div>
              {nextUnit && <Button variant="primary" onClick={() => act({type:"start", unitId:nextUnit.id})}>
                {localize(nextUnit.deployed ? "Activate" : "Deploy & activate")}<ChevronRight size={16} />
              </Button>}
            </section>
          )}
          <ActivationPanel match={match} onAction={act} />
          <ActiveUnitControls match={match} onAction={act} onDefeat={setDefeat} />
          <section
            ref={timelinePanel}
            className="match-timeline-section"
            aria-label={t("battlecompanion.timeline.track")}
          >
            <div className="match-section-heading">
              <div>
                <span className="eyebrow">{t("battlecompanion.phase.2")} {match.phase} {t("battlecompanion.timeline")}</span>
                <h2>
                  {localize(match.closedAt
                    ? "Match closed"
                    : match.finished
                      ? "Match finished"
                      : match.active
                        ? "Activation in progress"
                        : dueUnits(match).length
                          ? actingSide(match)
                            ? t("battlecompanion.p0.to.activate", { p0: sideName(actingSide(match)!) })
                            : "Opening tie — resolve the die roll"
                          : "No tokens in this round")}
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
                  {t("battlecompanion.next.occupied.round")}<ChevronRight size={15} />
                </Button>
                <Button
                  disabled={!canEndPhase(match)}
                  onClick={() => setPhaseDialog(true)}
                >
                  <Flag size={15} />
                  {localize(match.phase === match.phases ? "Finish match" : "End phase")}
                </Button>
              </div>
            </div>
            {!match.activationCount && (
              <label className="match-first-player">
                {t("battlecompanion.opening.tie.roll.winner")}<select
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
                  <option value="">{t("battlecompanion.not.yet.resolved.no.tie")}</option>
                  <option value="me">{t("battlecompanion.you")}</option>
                  <option value="opponent">{t("battlecompanion.opponent")}</option>
                </select>
              </label>
            )}
            {compactTimeline && !fullTimeline && <CompactTimeline match={match} onShowFull={() => setFullTimeline(true)}
              onDetails={(id) => { const card = cards.find(item => item.id === id); if (card) onDetails(card); }} />}
            {(!compactTimeline || fullTimeline) && <div
              className="timeline-scroll"
              role="region"
              aria-label={t("battlecompanion.ten.timeline.rounds")}
              tabIndex={0}
            >
              <div className="match-timeline">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((round) => (
                  <div
                    className={`timeline-space ${round === match.round ? "is-current" : ""}`}
                    key={round}
                  >
                    <strong>{t("attacklab.tl")} {localize(round)}</strong>
                    {(["me", "opponent"] as const).map((side) => (
                      <div className={`timeline-lane ${side}`} key={side}>
                        <span>{localize(side === "me" ? "YOU" : "OPP")}</span>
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
                              {localize(index + 1)}. {localize(unit.code ?? unit.name)}
                              <small>{unit.name}</small>
                            </span>
                          ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>}
            {compactTimeline && fullTimeline && <Button onClick={() => setFullTimeline(false)}>{t("battlecompanion.show.compact.timeline")}</Button>}
            <details className="battle-inline-help"><summary>{t("battlecompanion.how.timeline.order.works")}</summary>
            <p className="match-timeline-hint">
              {t("battlecompanion.top.token.acts.first.when.both.players.have.tokens")}</p>
            </details>
            {!!match.units.filter(
              (unit) => positionAt(unit.nextTick).phase > match.phase,
            ).length && (
              <div className="timeline-future">
                <strong>{t("battlecompanion.queued.for.later")}</strong>
                {match.units
                  .filter(
                    (unit) => positionAt(unit.nextTick).phase > match.phase,
                  )
                  .map((unit) => (
                    <span key={unit.id}>
                      {localize(sideName(unit.side))} · {unit.name} {t("battlecompanion.p")}{positionAt(unit.nextTick).phase} {t("battlecompanion.tl")}{" "}
                      {positionAt(unit.nextTick).round}
                    </span>
                  ))}
              </div>
            )}
          </section>
          <details ref={scoringPanel} className="battle-score-tools" open={scoringOpen}
            onToggle={(event) => setScoringOpen(event.currentTarget.open)}>
            <summary><Trophy size={18} /><span>{localize(match.finished ? "Match result & score" : "Record victory points")}</span>
              <strong>{localize(match.scores.me)} — {localize(match.scores.opponent)}</strong><ChevronDown size={18} /></summary>
          <div
            className="match-scoreboard"
            aria-label={t("battlecompanion.victory.point.scoreboard")}
          >
            {(["me", "opponent"] as const).map((side) => (
              <section className={`match-score ${side}`} key={side}>
                <span className="eyebrow">
                  {localize(side === "me" ? "YOUR" : "OPPONENT")} {t("battlecompanion.victory.points")}</span>
                <strong aria-label={t("battlecompanion.p0.victory.points", { p0: sideName(side) })}>
                  {localize(match.scores[side])}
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
                  {t("battlecompanion.garrison.defeated.2.vp")}</Button>
              </section>
            ))}
            <section className="match-score-entry">
              <h3>
                <Trophy size={17} />
                {localize(match.finished
                  ? matchResult(match) === "unresolved"
                    ? "Tie: last player to act not recorded"
                    : `${sideName(matchResult(match) as Side)} win${matchResult(match) === "me" ? "" : "s"}`
                  : "Record Objective / other VP")}
              </h3>
              {match.finished ? (
                <p>
                  {t("battlecompanion.highest.vp.wins.ties.go.to.the.last.player")}{" "}
                  {localize(match.closedAt
                    ? "This result is closed and read-only."
                    : "Use Undo to correct the final phase, or Close match to lock the result.")}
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
                    {t("battlecompanion.scoring.player")}<select
                      className="text-input"
                      value={scoreSide}
                      onChange={(event) =>
                        setScoreSide(event.target.value as Side)
                      }
                    >
                      <option value="me">{t("battlecompanion.you")}</option>
                      <option value="opponent">{t("battlecompanion.opponent")}</option>
                    </select>
                  </label>
                  <label>
                    {t("battlecompanion.vp.change")}<input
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
                    {t("battlecompanion.reason")}<input
                      className="text-input"
                      maxLength={200}
                      value={reason}
                      placeholder={t("battlecompanion.objective.goal.correction")}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>
                  <Button type="submit" variant="primary">
                    {t("battlecompanion.record.vp")}</Button>
                </form>
              )}
            </section>
          </div>
            <Button variant="ghost" onClick={() => {
              setScoringOpen(false);
              timelinePanel.current?.scrollIntoView({ block: "start" });
            }}>{t("battlecompanion.back.to.timeline")}</Button>
          </details>
          <div className="match-rosters">
            {(["me", "opponent"] as const).map((side) => {
              const units = match.units.filter((unit) => unit.side === side);
              return units.length ? (
                <section
                  key={side}
                  aria-label={t("battlecompanion.p0.unit.roster", { p0: sideName(side) })}
                >
                  <div className="match-section-heading">
                    <h2>{localize(side === "me" ? "Your squad" : "Opponent squad")}</h2>
                    <span className="badge">{units.length} {t("battlecompanion.tokens")}</span>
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
              <h2>{t("battlecompanion.tactics.used")}</h2>
              {match.deckName ? (
                <>
                  <p>
                    {localize(match.deckName)} ·{" "}
                    {match.tactics
                      .filter((card) => card.used)
                      .reduce((sum, card) => sum + card.quantity, 0)}{" "}
                    /{" "}
                    {match.tactics.reduce(
                      (sum, card) => sum + card.quantity,
                      0,
                    )}{" "}
                    {t("battlecompanion.marked.used")}</p>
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
                              {localize(card.code ?? card.cardId)}
                              {localize(card.quantity > 1
                                ? t("battlecompanion.quantity.p0", { p0: card.quantity })
                                : "")}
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
                            {t("battlecompanion.details")}</button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p>
                    {t("battlecompanion.draw.three.cards.at.setup.and.three.at.the")}</p>
                </>
              ) : (
                <p>
                  {t("battlecompanion.no.tactics.deck.attached.to.this.match.you.can")}</p>
              )}
              <label>
                {t("battlecompanion.battle.notes")}<textarea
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
              <h2>{t("battlecompanion.match.log")}</h2>
              <p>
                {t("battlecompanion.latest.80.entries")}{" "}
                {localize(match.closedAt
                  ? "The closed result is read-only."
                  : "Undo restores the complete previous state, including VP and Timeline (up to 20 actions).")}
              </p>
              <ol>
                {[...match.log].reverse().map((entry) => (
                  <li key={entry.id}>
                    <time dateTime={entry.at}>
                      {localize(new Date(entry.at).toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }))}
                    </time>
                    <span>{localizeNotice(entry.message)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
          <details className="match-rule-reference">
            <summary>{t("battlecompanion.rules.reference.manual.decisions")}</summary>
            <p>
              {t("battlecompanion.core.rulebook.v1.0.september.14.2026.pp.9")}</p>
            <p>
              {t("battlecompanion.defeat.award.the.defeated.unit.s.vp.to.the")}</p>
            <p>
              {t("battlecompanion.live.match.data.is.a.saved.snapshot.independent.of")}</p>
          </details>
        </>
      ))}
      <input
        className="sr-only"
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label={t("battlecompanion.import.match.json")}
        onChange={(event) => {
          void importFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {pending && (
        <Dialog
          title={t("battlecompanion.open.this.match")}
          onClose={() => setPending(null)}
        >
          <p className="dialog-copy">
            {t("battlecompanion.start")}{pending.name}{t("battlecompanion.with")} {pending.units.length} {t("battlecompanion.unit.tokens.the.current.match.remains.available.in.match")}{" "}
            {localize(pending.closedAt && "This imported result is closed and read-only.")}
          </p>
          <div className="match-toolbar">
            {match && (
              <Button
                onClick={() =>
                  downloadJson(matchFile(match), "hangar-match.json")
                }
              >
                {t("battlecompanion.export.current.match")}</Button>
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
              {t("battlecompanion.start.this.match")}</Button>
            <Button onClick={() => setPending(null)}>{t("admin.cancel")}</Button>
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
          title={t("battlecompanion.confirm.defeat.of.p0", { p0: defeat.name })}
          onClose={() => setDefeat(null)}
        >
          <p className="dialog-copy">
            {localize(sideName(defeat.side === "me" ? "opponent" : "me"))} {t("battlecompanion.gains")}{" "}
            {localize(defeat.vp)} {t("battlecompanion.vp.the.unit.receives.2.tl.returns.to.reserve")}</p>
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
              {t("battlecompanion.confirm.defeat")}</Button>
            <Button onClick={() => setDefeat(null)}>{t("admin.cancel")}</Button>
          </div>
        </Dialog>
      )}
      {quickScoreOpen && match && <QuickScoreDialog match={match}
        onClose={() => setQuickScoreOpen(false)}
        onRecord={(side, amount, reason) => {
          if (!safe(() => saved.act({ type: "score", side, amount, reason }))) return false;
          setNotice(t("battlecompanion.p0.p1.vp.p2.p3.use.undo.to.correct", { p0: amount > 0 ? "+" : "", p1: amount, p2: sideName(side), p3: reason }));
          return true;
        }} />}
      {historyOpen && <MatchHistory matches={saved.history} activeId={match?.id}
        onClose={() => setHistoryOpen(false)} onDelete={deleteStoredMatch}
        onResume={(id) => {
          if (!safe(() => saved.resume(id))) return false;
          setShowSetup(false); setPending(null); setNotice("Saved match opened."); return true;
        }} />}
      {reset && (
        <Dialog title={t("battlecompanion.reset.saved.match.data")} onClose={() => setReset(false)}>
          <p className="dialog-copy">
            {t("battlecompanion.export.the.unreadable.original.first.this.removes.all.saved")}</p>
          <div className="match-toolbar">
            <Button onClick={saved.recover}>{t("battlecompanion.export.original.match.data")}</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (safe(saved.clearStorage)) setReset(false);
              }}
            >
              {t("battlecompanion.reset.match.storage")}</Button>
            <Button onClick={() => setReset(false)}>{t("admin.cancel")}</Button>
          </div>
        </Dialog>
      )}
      {restartDialog && match && (
        <Dialog
          title={t("battlecompanion.reset.this.match")}
          onClose={() => setRestartDialog(false)}
        >
          <p className="dialog-copy">
            {t("battlecompanion.start.a.fresh.game.using.the.same.saved.squads")}</p>
          <p>
            {t("battlecompanion.the.squad.deck.snapshots.are.kept.even.if.the")}</p>
          <div className="match-toolbar">
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match-before-reset.json")
              }
            >
              {t("battlecompanion.export.before.reset")}</Button>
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
              {t("battlecompanion.reset.match")}</Button>
            <Button onClick={() => setRestartDialog(false)}>{t("admin.cancel")}</Button>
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
          title={t("battlecompanion.close.this.match.permanently")}
          onClose={() => setCloseDialog(false)}
        >
          <p className="dialog-copy">
            {t("battlecompanion.lock.the.current.score.you")}{localize(match.scores.me)} {t("battlecompanion.vp.opponent")}{" "}
            {localize(match.scores.opponent)} {t("battlecompanion.vp.record.any.unscored.objectives.before.closing.an.unfinished")}</p>
          <label className="field-label">
            {t("battlecompanion.last.player.to.act")}<select
              className="text-input"
              value={closingActor ?? ""}
              onChange={(event) =>
                setClosingActor(
                  event.target.value ? (event.target.value as Side) : null,
                )
              }
            >
              <option value="">{t("battlecompanion.not.recorded")}</option>
              <option value="me">{t("battlecompanion.you")}</option>
              <option value="opponent">{t("battlecompanion.opponent")}</option>
            </select>
          </label>
          <p>
            {t("battlecompanion.the.closed.result.remains.saved.and.exportable.but.gameplay")}</p>
          <div className="match-toolbar">
            <Button
              onClick={() =>
                downloadJson(matchFile(match), "hangar-match-before-close.json")
              }
            >
              {t("battlecompanion.export.before.closing")}</Button>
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
              {t("battlecompanion.close.match.permanently")}</Button>
            <Button onClick={() => setCloseDialog(false)}>{t("admin.cancel")}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
