import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useRef, useState } from "react";
import {
  Blocks,
  Command,
  Download,
  Eye,
  Save,
  Minus,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
import type { CardFilters } from "../domain/catalog";
import {
  setQuantity,
  totalCards,
  makeArchive,
  linkedBuilds,
} from "../domain/builds";
import {
  additionIssue,
  canCreateDeck,
  linkedSquad,
  OPERATION_STAR_ONE,
  requiredDeckSize,
  gamePhases,
  requiredSquadSize,
  tacticsEligibility,
} from "../domain/rules";
import { buildStatus } from "../domain/build-status";
import BuildValidation, { BuildStatusBadge } from "./BuildValidation";
import { downloadJson } from "../lib/files";
import { lockBodyScroll } from "../lib/scroll-lock";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { CatalogBrowser } from "./Catalog";
import { CardArtwork } from "./CardArtwork";
import TacticsEffect from "./TacticsEffect";
import { CardFaction } from "./CardFaction";
import { Button, EmptyState, SectionHeading } from "./ui";
import "../styles/builder-workspace.css";
import { useWorkspacePresentation } from "./WorkspacePresentation";

export default function Builder({
  kind,
  build,
  workspaceSquad,
  workspaceDeck,
  filters,
  onFiltersChange,
  showUnavailable: controlledShowUnavailable,
  onShowUnavailableChange,
  cards,
  builds,
  onOpen,
  onChange,
  onCreate,
  onGuide,
  onDetails,
  onStageChange = () => {},
  onSelectSquad = onOpen,
  onBattle,
  onSave,
  onPreviewSummary,
  previewName,
}: {
  kind: BuildKind;
  build?: Build;
  workspaceSquad?: Build;
  workspaceDeck?: Build;
  filters?: CardFilters;
  onFiltersChange?: (filters: CardFilters) => void;
  showUnavailable?: boolean;
  onShowUnavailableChange?: (show: boolean) => void;
  cards: Card[];
  builds: Build[];
  onOpen: (build: Build) => void;
  onChange: (build: Build) => boolean | void;
  onCreate: (kind: BuildKind, squadId?: string) => void;
  onGuide: () => void;
  onDetails: (card: Card) => void;
  onStageChange?: (kind: BuildKind) => void;
  onSelectSquad?: (squad: Build) => void;
  onBattle?: (squad: Build) => void;
  onSave?: (build: Build) => boolean;
  onPreviewSummary?: (draft: Build, target: Build) => void;
  previewName?: string;
}) {
  const { modern } = useWorkspacePresentation();
  const isSquad = kind === "squad";
  const compactSelection = useMediaQuery("(max-width: 950px)");
  const [selectionExpanded, setSelectionExpanded] = useState(false);
  const [contextExpanded, setContextExpanded] = useState(false);
  const [tacticsEditError, setTacticsEditError] = useState("");
  const [removedTactic, setRemovedTactic] = useState<{
    buildId: string;
    entry: Build["entries"][number];
    index: number;
    name: string;
  } | null>(null);
  const selectionDialog = useRef<HTMLDialogElement>(null);
  const selectionTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!compactSelection || !selectionExpanded) return;
    const dialog = selectionDialog.current;
    const unlockScroll = lockBodyScroll();
    dialog?.showModal();
    dialog?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      dialog?.close();
      unlockScroll();
    };
  }, [compactSelection, selectionExpanded]);
  useEffect(() => { setSelectionExpanded(false); }, [compactSelection]);
  function closeSelection() {
    setSelectionExpanded(false);
  }
  const [name, setName] = useState(previewName ?? build?.name ?? "");
  useEffect(() => {
    const savedName = previewName ?? build?.name ?? "";
    setName(draft => draft.trim() === savedName ? draft : savedName);
  }, [build?.name, previewName]);
  const [localShowUnavailable, setLocalShowUnavailable] = useState(false);
  const showUnavailable = controlledShowUnavailable ?? localShowUnavailable;
  const setShowUnavailable = onShowUnavailableChange ?? setLocalShowUnavailable;
  const [saveFeedback, setSaveFeedback] = useState<{
    fingerprint: string;
    success: boolean;
    message: string;
  } | null>(null);
  const fingerprint = (item: Build) =>
    JSON.stringify({
      id: item.id,
      name: item.name,
      notes: item.notes,
      entries: item.entries,
      scenario: item.scenario,
      squadId: item.squadId,
      squadSize: item.squadSize,
      phases: item.phases,
    });
  function saveSelection() {
    if (!build || !onSave) return;
    const next = {
      ...build,
      name: name.trim() || build.name,
      updatedAt: new Date().toISOString(),
    };
    let success = false;
    try {
      success = onSave(next);
    } catch {
      success = false;
    }
    if (success) setName(next.name);
    setSaveFeedback({
      fingerprint: fingerprint(success ? next : build),
      success,
      message: success
        ? `${isSquad ? "Squad" : "Deck"} saved to My archive on this browser.`
        : "Unable to save locally. Your selection is still visible; check browser storage and export a backup.",
    });
  }
  const status = build ? buildStatus(build, cards, builds) : null;
  const squad = isSquad
    ? build
    : build
      ? linkedSquad(build, builds)
      : workspaceSquad;
  const deckReady = canCreateDeck(squad, cards);
  const relatedDecks = builds.filter(
    (item) => item.kind === "deck" && item.squadId === squad?.id,
  );
  const tactics = isSquad
    ? workspaceDeck?.squadId === squad?.id ? workspaceDeck : relatedDecks[0]
    : build;
  const tacticsAccessible = deckReady || relatedDecks.length > 0;
  const phases = gamePhases(squad);
  const targetSize = requiredDeckSize(squad);
  const squadSize = requiredSquadSize(squad);
  const selectedCount = build ? totalCards(build) : 0;
  const excessCards = selectedCount - targetSize;
  const availableCards =
    isSquad || showUnavailable
      ? cards
      : cards.filter(
          (card) =>
            card.kind === "tactics" &&
            tacticsEligibility(card, squad, cards).allowed,
        );
  const getAddIssue = (card: Card) =>
    build ? additionIssue(build, card, cards, builds) : "Create a build first.";
  const visibleSaveFeedback =
    build && saveFeedback?.fingerprint === fingerprint(build)
      ? saveFeedback
      : null;
  function add(card: Card) {
    if (!build || getAddIssue(card)) return;
    onChange(
      setQuantity(
        build,
        card.id,
        (build.entries.find((entry) => entry.cardId === card.id)?.quantity ??
          0) + 1,
      ),
    );
  }
  function chooseSquad(id: string) {
    const next = builds.find((item) => item.id === id && item.kind === "squad");
    if (!next) return;
    if (!isSquad && build)
      onChange({
        ...build,
        squadId: next.id,
        updatedAt: new Date().toISOString(),
      });
    onSelectSquad(next);
  }
  const canUndoRemoval = removedTactic && build?.id === removedTactic.buildId &&
    !build.entries.some(entry => entry.cardId === removedTactic.entry.cardId);

  function removeTactic(index: number, card?: Card) {
    if (!build) return;
    const entry = build.entries[index];
    if (onChange(setQuantity(build, entry.cardId, 0)) === false) {
      setTacticsEditError("Could not remove the card. Check browser storage and try again.");
      return;
    }
    setTacticsEditError("");
    setRemovedTactic({ buildId: build.id, entry, index, name: card?.name ?? entry.cardId });
  }

  function undoTacticRemoval() {
    if (!build || !removedTactic || !canUndoRemoval) return;
    const entries = [...build.entries];
    entries.splice(removedTactic.index, 0, removedTactic.entry);
    if (onChange({ ...build, entries, updatedAt: new Date().toISOString() }) === false) {
      setTacticsEditError("Could not restore the card. Check browser storage and try again.");
      return;
    }
    setTacticsEditError("");
    setRemovedTactic(null);
  }

  const deckSummary = (
    <div className="tactics-selection-progress" role="status" aria-atomic="true">
      <strong>{selectedCount} / {targetSize}</strong>
      <span>{excessCards > 0 ? `Remove ${excessCards} ${excessCards === 1 ? "card" : "cards"}`
        : excessCards < 0 ? `Add ${-excessCards} ${excessCards === -1 ? "card" : "cards"}`
        : "Target size reached"}</span>
    </div>
  );

  const removalFeedback = <>
    {tacticsEditError && <p role="alert" className="error-text">{tacticsEditError}</p>}
    {canUndoRemoval && (
      <div className="tactics-removal-feedback">
        <span role="status">Removed {removedTactic.name}.</span>
        <Button onClick={undoTacticRemoval}><RotateCcw size={15} aria-hidden="true" />Undo</Button>
      </div>
    )}
  </>;

  const selectionContents = build ? (
    <>
            <div className="panel-title">
              <span className="eyebrow">
                YOUR {isSquad ? "SQUAD" : "SELECTION"}
              </span>
              {status && <BuildStatusBadge state={status.state} />}
            </div>
            <label className="field-label" htmlFor="build-name">
              Build name
            </label>
            <input
              id="build-name"
              className="text-input build-name"
              value={name}
              maxLength={100}
              onChange={(event) => {
                setName(event.target.value);
                if (event.target.value.trim())
                  onChange({
                    ...build,
                    name: event.target.value.trim(),
                    updatedAt: new Date().toISOString(),
                  });
              }}
              onBlur={() => setName(name.trim() || build.name)}
            />
            {isSquad ? (
              <div className="build-total">
                <span>Selected units</span><strong>{selectedCount} / {squadSize}</strong>
              </div>
            ) : !compactSelection && <>{deckSummary}{removalFeedback}</>}
            <div className="build-entries">
              {build.entries.length ? (
                build.entries.map((entry, index) => {
                  const card = cards.find(
                    (candidate) => candidate.id === entry.cardId,
                  );
                  if (!isSquad) {
                    const eligibility = card && tacticsEligibility(card, squad, cards);
                    const effectText = card && tacticsEffectText(card.text);
                    return <div className="tactics-selection-entry" key={entry.cardId}>
                      {card && <button type="button" className="tactics-selection-art"
                        aria-label={`View original card: ${card.name}`} onClick={() => onDetails(card)}>
                        <span aria-hidden="true"><CardArtwork card={card} /></span>
                      </button>}
                      <div className="tactics-selection-info">
                        <strong>{card?.name ?? entry.cardId}</strong>
                        <div className="tactics-selection-meta">
                          <small>{card ? card.code : "Unresolved card"}</small>
                          {card && <CardFaction card={card} />}
                          {entry.quantity > 1 && <small className="error-text">{entry.quantity} copies · duplicates</small>}
                        </div>
                      </div>
                      <Button className="tactics-selection-remove" aria-label={`Remove ${card?.name ?? entry.cardId}`}
                        onClick={() => removeTactic(index, card)}><Trash2 size={16} aria-hidden="true" /></Button>
                      {card && <div className="tactics-selection-effect">
                        {effectText ? <TacticsEffect text={effectText} />
                          : <small>Effect available on the original card.</small>}
                        {eligibility && !eligibility.allowed && <small className="error-text">{eligibility.reason}</small>}
                      </div>}
                    </div>;
                  }
                  return (
                    <div className="build-entry" key={entry.cardId}>
                      <div>
                        {card ? (
                          <button onClick={() => onDetails(card)}>
                            {card.name}
                          </button>
                        ) : (
                          <strong>{entry.cardId}</strong>
                        )}
                        <small>
                          {card
                            ? (card.code ?? "Code not transcribed")
                            : "Unresolved card · reference preserved"}
                        </small>
                        {card && <CardFaction card={card} />}
                      </div>
                      <div className="quantity-control">
                        <button
                          aria-label={`Decrease quantity of ${card?.name ?? entry.cardId}`}
                          onClick={() =>
                            onChange(
                              setQuantity(
                                build,
                                entry.cardId,
                                entry.quantity - 1,
                              ),
                            )
                          }
                        >
                          <Minus size={13} />
                        </button>
                        <span>{entry.quantity}</span>
                        <button
                          disabled={
                            entry.quantity >= 9999 ||
                            !card ||
                            Boolean(getAddIssue(card))
                          }
                          title={card ? getAddIssue(card) : "Card unavailable"}
                          aria-label={`Increase quantity of ${card?.name ?? entry.cardId}`}
                          onClick={() =>
                            onChange(
                              setQuantity(
                                build,
                                entry.cardId,
                                entry.quantity + 1,
                              ),
                            )
                          }
                        >
                          <Plus size={13} />
                        </button>
                        <button
                          aria-label={`Remove ${card?.name ?? entry.cardId}`}
                          onClick={() =>
                            onChange(setQuantity(build, entry.cardId, 0))
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="selection-empty">
                  <Plus size={24} strokeWidth={1} />
                  <p>
                    Your selection is empty.
                    <br />
                    Add a card to get started.
                  </p>
                </div>
              )}
            </div>
            <label className="field-label" htmlFor="build-notes">
              Personal notes
            </label>
            <textarea
              id="build-notes"
              className="text-input"
              rows={3}
              maxLength={10000}
              placeholder="Ideas, combinations, next tests…"
              value={build.notes}
              onChange={(event) =>
                onChange({
                  ...build,
                  notes: event.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
            />
            {status && <BuildValidation status={status}
              onEditUnits={() => {
                closeSelection();
                if (status.missingSquad) {
                  setContextExpanded(true);
                  requestAnimationFrame(() => document.getElementById("linked-squad")?.focus());
                } else onStageChange("squad");
              }} onGuide={onGuide} />}
            {onSave && (
              <div className="builder-save-actions">
                <Button
                  className="w-full"
                  variant="primary"
                  onClick={saveSelection}
                >
                  <Save size={16} />
                  {isSquad ? "Save squad" : "Save deck"}
                </Button>
                {visibleSaveFeedback && (
                  <p
                    className={
                      visibleSaveFeedback.success
                        ? "save-feedback"
                        : "error-text"
                    }
                  >
                    {visibleSaveFeedback.message}
                  </p>
                )}
              </div>
            )}
            <Button
              className="w-full"
              onClick={() =>
                downloadJson(
                  makeArchive(linkedBuilds(build, builds)),
                  `hangar-${kind}.json`,
                )
              }
            >
              <Download size={16} />
              Export linked builds
            </Button>
    </>
  ) : null;
  return (
    <div className="builder-workspace">
      <SectionHeading
        eyebrow="WORKSHOP / SQUAD & TACTICS"
        title={modern ? "Squad & Tactics Builder" : "SQUAD & TACTICS BUILDER"}
      >
        <div className="builder-toolbar">
          <Button onClick={() => onCreate("squad")}>
            <Plus size={16} />
            New squad
          </Button>
          {build && onSave && (
            <Button variant="primary" onClick={saveSelection}>
              <Save size={16} />
              {isSquad ? "Save squad" : "Save deck"}
            </Button>
          )}
          {onBattle && squad && (
            <Button disabled={!deckReady} onClick={() => onBattle(squad)}>
              Start battle
            </Button>
          )}
          {onPreviewSummary && build && squad && (
            <Button onClick={() => onPreviewSummary({ ...build, name: name.trim() || build.name }, tactics ?? squad)}>
              <Eye size={16} />
              Preview summary
            </Button>
          )}
        </div>
      </SectionHeading>
      <p className="page-intro builder-intro">Build units and tactics together. Your draft saves as you go.</p>
      {visibleSaveFeedback && (
        <p
          className={
            visibleSaveFeedback.success ? "save-feedback" : "error-text"
          }
          role={visibleSaveFeedback.success ? "status" : "alert"}
        >
          {visibleSaveFeedback.message}
        </p>
      )}
      <nav className="builder-tabs" aria-label="Builder sections">
        <button
          type="button"
          aria-pressed={isSquad}
          onClick={() => onStageChange("squad")}
        >
          <Blocks size={18} />
          <span>Units</span>
          <small>
            {squad ? `${totalCards(squad)} ${totalCards(squad) === 1 ? "unit" : "units"} selected` : "Create a squad"}
          </small>
        </button>
        <button
          type="button"
          aria-pressed={!isSquad}
          disabled={isSquad && !tacticsAccessible}
          title={
            !tacticsAccessible
              ? "Add one unit to start exploring tactics. No need to complete your squad."
              : undefined
          }
          onClick={() => onStageChange("deck")}
        >
          <Command size={18} />
          <span>Tactics</span>
          <small>
            {tactics
              ? `${totalCards(tactics)} / ${targetSize} cards`
              : deckReady ? "Explore & add cards" : "Unlocks after your first unit"}
          </small>
        </button>
      </nav>
      <details className="force-context workspace-context builder-settings" aria-label="Squad and deck workspace"
        open={contextExpanded}>
        <summary onClick={(event) => {
          event.preventDefault();
          setContextExpanded((previous) => !previous);
        }}>
          <span className="builder-settings-name"><strong>{squad?.name ?? "Choose a squad"}</strong><small>Squad & deck settings</small></span>
          {squad && <span className="builder-settings-format">{squadSize} units <i>·</i> {phases} phases <i>·</i> {targetSize} tactics</span>}
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        <div className="workspace-selectors">
          <label htmlFor="linked-squad">
            {isSquad ? "Current squad" : "Linked squad"}
            <select
              className="text-input"
              id="linked-squad"
              value={squad?.id ?? ""}
              onChange={(event) => chooseSquad(event.target.value)}
            >
              <option value="" disabled>
                Choose a squad…
              </option>
              {!isSquad && build?.squadId && !squad && (
                <option value="">Missing squad — choose another</option>
              )}
              {builds
                .filter((item) => item.kind === "squad")
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          {!isSquad && !!relatedDecks.length && (
            <label htmlFor="workspace-deck">
              Tactics deck
              <select
                className="text-input"
                id="workspace-deck"
                value={build?.id ?? ""}
                onChange={(event) => {
                  const next = relatedDecks.find(
                    (item) => item.id === event.target.value,
                  );
                  if (next) onOpen(next);
                }}
              >
                <option value="" disabled>
                  Choose an existing deck…
                </option>
                {relatedDecks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {squad ? (
          <p>
            {squad.entries
              .map(
                (entry) =>
                  `${entry.quantity}× ${cards.find((card) => card.id === entry.cardId)?.name ?? entry.cardId}`,
              )
              .join(" · ") ||
              "Add at least one available unit before creating a tactics deck."}
          </p>
        ) : (
          <p>Select or create a squad before creating a tactics deck.</p>
        )}
        {!isSquad && squad && (
          <div className="linked-build-actions">
            <Button onClick={() => onStageChange("squad")}>Edit squad</Button>
            {build && (
              <Button
                disabled={!deckReady}
                onClick={() => onCreate("deck", squad.id)}
              >
                <Plus size={15} />
                New linked deck
              </Button>
            )}
          </div>
        )}
      {squad && (
        <div className="builder-configuration">
          {isSquad && build && (
            <fieldset className="squad-format">
              <legend>Squad size</legend>
              <div className="squad-format-options">
                {([3, 5] as const).map((size) => (
                  <label key={size} className={squadSize === size ? "selected" : ""}>
                    <input type="radio" name="squad-size" value={size}
                      checked={squadSize === size}
                      onChange={() => onChange({ ...build, squadSize: size, updatedAt: new Date().toISOString() })} />
                    <span>{size} units</span>
                  </label>
                ))}
              </div>
              <p>You can explore tactics before completing your squad.</p>
            </fieldset>
          )}
          <fieldset className="game-format">
            <legend>Game phases</legend>
            <div className="game-format-control">
              <label className="sr-only" htmlFor="game-phases">Number of game phases</label>
              <select id="game-phases" className="text-input" value={phases}
                onChange={(event) => onChange({ ...squad, phases: Number(event.target.value), updatedAt: new Date().toISOString() })}>
                {[...new Set([2, 3, 4, 5, phases])].sort((a, b) => a - b).map((count) => (
                  <option key={count} value={count}>{count} phases</option>
                ))}
              </select>
              <strong>{targetSize} tactics cards</strong>
            </div>
            <p>Deck size follows game phases, independently of squad size.</p>
          </fieldset>
          {isSquad && build && <fieldset className="game-format">
            <legend>Scenario</legend>
            <label className="sr-only" htmlFor="builder-scenario">Scenario</label>
            <select id="builder-scenario" className="text-input" value={squad.scenario?.name ?? ""}
              onChange={event => onChange({ ...squad, updatedAt: new Date().toISOString(),
                scenario: { ...squad.scenario, name: event.target.value, phases: squad.scenario?.phases ?? phases },
              })}>
              <option value="">No scenario selected</option>
              {[...new Set([OPERATION_STAR_ONE, squad.scenario?.name].filter(Boolean))].map(name =>
                <option key={name} value={name}>{name}</option>,
              )}
            </select>
            <p>Enables scenario-labelled Tactics. Check the scenario sheet for setup and Carrier requirements.</p>
          </fieldset>}
        </div>
      )}
      </details>
      {!build ? (
        <div className="start-build">
          <div className="empty-icon">
            {isSquad ? <Blocks size={30} /> : <Command size={30} />}
          </div>
          <h2>
            {isSquad
              ? "Start with one unit."
              : "Create a deck for your squad."}
          </h2>
          <p>
            {isSquad
              ? "Create a squad and add a unit. You can explore tactics straight away and choose the rest of your units as you go."
              : deckReady
                ? `The deck will be linked to “${squad!.name}”. Only generic tactics and cards unlocked by its units will appear.`
                : "Choose a squad with at least one available unit first. Switch to Units to add one."}
          </p>
          {isSquad ? (
            <Button variant="primary" onClick={() => onCreate("squad")}>
              <Plus size={16} />
              Create a squad
            </Button>
          ) : (
            <>
              <Button
                variant="primary"
                disabled={!deckReady}
                onClick={() => {
                  if (deckReady) onCreate("deck", squad!.id);
                }}
              >
                <Plus size={16} />
                Create linked deck
              </Button>
              <Button onClick={() => onStageChange("squad")}>
                Choose squad units
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="builder-layout">
          <div className="builder-catalog">
            {!isSquad && (
              <section
                className="tactics-availability"
                aria-label="Tactics eligibility"
              >
                <p>
                  Showing generic tactics, matching Signature cards, and tactics
                  unlocked by your squad’s traits. Changes to units immediately
                  recheck this deck; incompatible selections are preserved and
                  flagged.
                </p>
                <p>
                  Collect as many different tactics as you like, then trim your
                  selection to {targetSize} cards before play. You can save your
                  draft at any size.
                </p>
                <label className="availability-toggle">
                  <input
                    type="checkbox"
                    checked={showUnavailable}
                    onChange={(event) =>
                      setShowUnavailable(event.target.checked)
                    }
                  />
                  Show unavailable tactics and their requirements
                </label>
              </section>
            )}
            <div className="panel-title">
              <span className="eyebrow">
                {isSquad ? "AVAILABLE UNITS" : "AVAILABLE TACTICS"}
              </span>
              <span className="live-dot" />
            </div>
            {!isSquad && !squad && !showUnavailable ? (
              <EmptyState
                title="Link a squad to unlock tactics"
                description="Choose a squad above, or show unavailable tactics to read their requirements."
              />
            ) : (
              <CatalogBrowser
                compact
                cards={availableCards}
                catalogContext={cards}
                filters={filters}
                onFiltersChange={onFiltersChange}
                kind={isSquad ? "unit" : "tactics"}
                onDetails={onDetails}
                onAdd={add}
                onGuide={onGuide}
                getAddIssue={getAddIssue}
                getSelectedQuantity={(card: Card) => build.entries.find((entry) => entry.cardId === card.id)?.quantity ?? 0}
                getCardNote={
                  !isSquad
                    ? (card) => tacticsEligibility(card, squad, cards).reason
                    : undefined
                }
              />
            )}
          </div>
          {!compactSelection && <aside className="build-panel builder-selection-desktop" aria-label="Current selection">
            {selectionContents}
          </aside>}
        </div>
      )}
      {build && (
        <>
          <button ref={selectionTrigger} type="button" className="builder-selection-launcher"
            aria-label={modern ? undefined : "Open selection"}
            aria-controls="builder-selection-dialog"
            aria-describedby={modern ? undefined : "builder-selection-count"}
            aria-expanded={selectionExpanded} onClick={() => setSelectionExpanded(true)}>
            <span><strong>{isSquad ? "Your squad" : "Your tactics"}</strong>
              {modern && status ? <BuildStatusBadge state={status.state} /> : <small>Review & edit selection</small>}</span>
            <span id="builder-selection-count" className="builder-selection-launcher-count" aria-live="polite" aria-atomic="true">{selectedCount} / {isSquad ? squadSize : targetSize}</span>
            {modern && <span className="sr-only"> Open selection</span>}
            <ChevronUp size={20} aria-hidden="true" />
          </button>
          {compactSelection && (
            <dialog ref={selectionDialog} id="builder-selection-dialog" className="builder-selection-dialog"
              aria-labelledby="builder-selection-title" onCancel={(event) => { event.preventDefault(); closeSelection(); }}
              onClick={(event) => { if (event.target === event.currentTarget) closeSelection(); }}>
              <div className="builder-selection-dialog-heading">
                <div><h2 id="builder-selection-title">{isSquad ? "Your squad" : "Your tactics"}</h2>{!isSquad && deckSummary}</div>
                <button type="button" className="navigation-toggle" aria-label="Close selection" onClick={closeSelection}><X size={20} /></button>
              </div>
              <div className="build-panel">{selectionContents}</div>
              <div className="builder-selection-return">{!isSquad && removalFeedback}<Button className="w-full" variant="primary" onClick={closeSelection}>Back to available {isSquad ? "units" : "tactics"}</Button></div>
            </dialog>
          )}
        </>
      )}
    </div>
  );
}
