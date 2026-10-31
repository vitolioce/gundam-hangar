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
} from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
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
  tacticsEligibility,
  validateBuild,
} from "../domain/rules";
import { downloadJson } from "../lib/files";
import { CatalogBrowser } from "./Catalog";
import { CardFaction } from "./CardFaction";
import { Button, EmptyState, SectionHeading } from "./ui";

export default function Builder({
  kind,
  build,
  workspaceSquad,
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
  const [name, setName] = useState(build?.name ?? "");
  const [showUnavailable, setShowUnavailable] = useState(false);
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
  function changeScenario(changes: Partial<NonNullable<Build["scenario"]>>) {
    if (!build || !isSquad) return;
    onChange({
      ...build,
      scenario: { name: "", phases: 2, ...build.scenario, ...changes },
      updatedAt: new Date().toISOString(),
    });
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
      <p className="page-intro">
        Choose your units first, then build their tactics deck. Generic tactics
        and cards unlocked by your squad are shown automatically. Changes are
        saved locally.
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
      <nav className="builder-steps" aria-label="Build steps">
        <button
          type="button"
          aria-pressed={isSquad}
          onClick={() => onStageChange("squad")}
        >
          <Blocks size={18} />
          <span>1. Squad</span>
          <small>
            {squad ? `${totalCards(squad)} units` : "Choose units first"}
          </small>
        </button>
        <button
          type="button"
          aria-pressed={!isSquad}
          disabled={isSquad && !deckReady}
          title={
            !deckReady
              ? "Select a squad with at least one available unit first."
              : undefined
          }
          onClick={() => onStageChange("deck")}
        >
          <Command size={18} />
          <span>2. Tactics</span>
          <small>
            {deckReady
              ? `${requiredDeckSize(squad)} cards required`
              : "Requires a squad"}
          </small>
        </button>
      </nav>
      <section className="force-context" aria-label="Squad and deck workspace">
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
            <Button onClick={() => onOpen(squad)}>Edit squad</Button>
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
      </section>
      {!build ? (
        <div className="start-build">
          <div className="empty-icon">
            {isSquad ? <Blocks size={30} /> : <Command size={30} />}
          </div>
          <h2>
            {isSquad
              ? "Start with your squad."
              : "Create a deck for your squad."}
          </h2>
          <p>
            {isSquad
              ? "Create a squad, choose its units, then continue to tactics."
              : deckReady
                ? `The deck will be linked to “${squad!.name}”. Only generic tactics and cards unlocked by its units will appear.`
                : "Choose a squad with at least one available unit first. You can return to step 1 to add units."}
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
            {isSquad ? (
              <section
                className="force-context"
                aria-label="Scenario and linked decks"
              >
                <h2>Scenario & tactics decks</h2>
                <p>
                  The scenario sets your unit count (often 3 or 5). Factions may
                  be mixed. Check scenario-specific restrictions and Carriers
                  separately.
                </p>
                <div className="scenario-fields">
                  <label>
                    Scenario name (optional)
                    <input
                      className="text-input"
                      maxLength={200}
                      value={build.scenario?.name ?? ""}
                      onChange={(event) =>
                        changeScenario({ name: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Required units
                    <input
                      className="text-input"
                      type="number"
                      min={1}
                      max={9999}
                      placeholder="Set from scenario"
                      value={build.scenario?.unitCount ?? ""}
                      onChange={(event) => {
                        const value = event.target.valueAsNumber;
                        if (
                          event.target.value === "" ||
                          (Number.isInteger(value) &&
                            value >= 1 &&
                            value <= 9999)
                        )
                          changeScenario({
                            unitCount:
                              event.target.value === "" ? undefined : value,
                          });
                      }}
                    />
                  </label>
                  <label>
                    Game phases
                    <input
                      className="text-input"
                      type="number"
                      min={2}
                      max={9999}
                      value={build.scenario?.phases ?? 2}
                      onChange={(event) => {
                        const value = event.target.valueAsNumber;
                        if (
                          Number.isInteger(value) &&
                          value >= 2 &&
                          value <= 9999
                        )
                          changeScenario({ phases: value });
                      }}
                    />
                  </label>
                </div>
                <p>
                  {requiredDeckSize(build)} different tactics per deck.
                  Signature cards are optional.
                </p>
                <div className="linked-build-actions">
                  {relatedDecks.map((deck) => (
                    <Button key={deck.id} onClick={() => onOpen(deck)}>
                      Open {deck.name}
                    </Button>
                  ))}
                  <Button
                    disabled={!deckReady}
                    title={
                      !deckReady
                        ? "Add at least one available unit first."
                        : undefined
                    }
                    onClick={() => onCreate("deck", build.id)}
                  >
                    <Plus size={15} />
                    Create linked deck
                  </Button>
                </div>
              </section>
            ) : (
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
          <aside className="build-panel">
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
                {isSquad
                  ? build.scenario?.unitCount
                    ? ` / ${build.scenario.unitCount}`
                    : ""
                  : ` / ${requiredDeckSize(squad)}`}
              </strong>
            </div>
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
                  {(
                    isSquad
                      ? build.scenario?.unitCount
                      : squad?.scenario?.unitCount
                  )
                    ? "Core composition checks passed."
                    : "No detected copy or eligibility errors. Scenario size still needs review."}
                </p>
              )}
              <p>
                Core Rulebook v1.0, pp. 39–41. Scenario-specific rules,
                Carriers, and effect targeting require manual review.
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
          </aside>
        </div>
      )}
    </>
  );
}
