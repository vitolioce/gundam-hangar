import { useState } from "react";
import {
  Blocks,
  Command,
  Download,
  Save,
  Minus,
  Plus,
  Trash2,
  TriangleAlert,
  ChevronDown,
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
  requiredDeckSize,
  gamePhases,
  requiredSquadSize,
  tacticsEligibility,
  validateBuild,
} from "../domain/rules";
import { downloadJson } from "../lib/files";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { CatalogBrowser } from "./Catalog";
import { CardFaction } from "./CardFaction";
import { Button, EmptyState, SectionHeading } from "./ui";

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
  onChange: (build: Build) => void;
  onCreate: (kind: BuildKind, squadId?: string) => void;
  onGuide: () => void;
  onDetails: (card: Card) => void;
  onStageChange?: (kind: BuildKind) => void;
  onSelectSquad?: (squad: Build) => void;
  onBattle?: (squad: Build) => void;
  onSave?: (build: Build) => boolean;
}) {
  const isSquad = kind === "squad";
  const compactSelection = useMediaQuery("(max-width: 950px)");
  const [selectionExpanded, setSelectionExpanded] = useState(false);
  const [contextExpanded, setContextExpanded] = useState(false);
  const [name, setName] = useState(build?.name ?? "");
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
  const issues = build ? validateBuild(build, cards, builds) : [];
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
  const needsReview = issues.some((issue) => issue.code !== "gameplay-data");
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
  return (
    <>
      <SectionHeading
        eyebrow="WORKSHOP / SQUAD & TACTICS"
        title="SQUAD & TACTICS BUILDER"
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
        </div>
      </SectionHeading>
      <p className="page-intro builder-intro">
        <span className="desktop-copy">
        Build your squad and tactics together. Add a unit, explore its tactics,
        and switch between tabs as you find new combinations. Changes are saved
        locally, including unfinished drafts.
        </span>
        <span className="mobile-copy">Switch between units and tactics as you build. Drafts save locally.</span>
      </p>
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
      <details className="force-context workspace-context" aria-label="Squad and deck workspace"
        open={!compactSelection || contextExpanded}>
        <summary onClick={(event) => {
          event.preventDefault();
          setContextExpanded((previous) => !previous);
        }}>
          <span><strong>{squad?.name ?? "Choose a squad"}</strong><small>{isSquad ? "Change squad" : "Change squad or deck"}</small></span>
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
      </details>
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
        </div>
      )}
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
          <div>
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
                getCardNote={
                  !isSquad
                    ? (card) => tacticsEligibility(card, squad, cards).reason
                    : undefined
                }
              />
            )}
          </div>
          <details className="build-panel" open={!compactSelection || selectionExpanded}>
            <summary className="selection-summary" onClick={(event) => {
              event.preventDefault();
              setSelectionExpanded((previous) => !previous);
            }}>
              <span>{isSquad ? "Your squad" : "Your tactics"}</span>
              <strong>{selectedCount} / {isSquad ? squadSize : targetSize}</strong>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="panel-title">
              <span className="eyebrow">
                YOUR {isSquad ? "SQUAD" : "SELECTION"}
              </span>
              <span className="badge">
                {needsReview ? "NEEDS REVIEW" : "CORE CHECKED"}
              </span>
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
            <div className="build-total">
              <span>{isSquad ? "Selected units" : "Selected cards"}</span>
              <strong>
                {totalCards(build)}
                {` / ${isSquad ? squadSize : targetSize}`}
              </strong>
            </div>
            {!isSquad && (
              <div
                className={`deck-progress${excessCards > 0 ? " deck-progress-over" : ""}`}
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                <strong>
                  {excessCards > 0
                    ? `Remove ${excessCards} ${excessCards === 1 ? "card" : "cards"} to reach ${targetSize}.`
                    : excessCards < 0
                      ? `Add ${-excessCards} more ${excessCards === -1 ? "card" : "cards"} to reach ${targetSize}.`
                      : "Target size reached."}
                </strong>
                <p>
                  {excessCards === 0
                    ? "You can keep exploring and add more options. Check composition below before play."
                    : "You can save this draft and keep exploring. Refine your selection before play."}
                </p>
              </div>
            )}
            <div className="build-entries">
              {build.entries.length ? (
                build.entries.map((entry) => {
                  const card = cards.find(
                    (candidate) => candidate.id === entry.cardId,
                  );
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
                        {card &&
                          !isSquad &&
                          !tacticsEligibility(card, squad, cards).allowed && (
                            <small className="error-text">
                              {tacticsEligibility(card, squad, cards).reason}
                            </small>
                          )}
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
            <div className="validation">
              <div>
                <TriangleAlert size={16} />
                <strong>Build validation</strong>
              </div>
              {issues.map((issue, index) => (
                <p
                  key={index}
                  className={issue.severity === "error" ? "error-text" : ""}
                >
                  {issue.message}
                </p>
              ))}
              {!issues.some((issue) => issue.severity === "error") && (
                <p>
                  Core composition checks passed.
                </p>
              )}
              <p>
                Core Rulebook v1.0, pp. 39–41. Check Carriers and card effect
                targeting before play.
              </p>
              <button className="text-link" onClick={onGuide}>
                Composition rules & sources
              </button>
            </div>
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
          </details>
        </div>
      )}
    </>
  );
}
