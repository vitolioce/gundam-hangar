import { useState } from "react";
import {
  Blocks,
  Command,
  Download,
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
  cards,
  builds,
  onOpen,
  onChange,
  onCreate,
  onGuide,
  onDetails,
}: {
  kind: BuildKind;
  build?: Build;
  cards: Card[];
  builds: Build[];
  onOpen: (build: Build) => void;
  onChange: (build: Build) => void;
  onCreate: (kind: BuildKind, squadId?: string) => void;
  onGuide: () => void;
  onDetails: (card: Card) => void;
}) {
  const isSquad = kind === "squad";
  const [name, setName] = useState(build?.name ?? "");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const issues = build ? validateBuild(build, cards, builds) : [];
  const squad = build && (isSquad ? build : linkedSquad(build, builds));
  const relatedDecks = builds.filter(
    (item) => item.kind === "deck" && item.squadId === build?.id,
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
  function add(card: Card) {
    if (!build || getAddIssue(card)) return;
    const quantity =
      build.entries.find((entry) => entry.cardId === card.id)?.quantity ?? 0;
    onChange(setQuantity(build, card.id, quantity + 1));
  }
  return (
    <>
      <SectionHeading
        eyebrow={`WORKSHOP / ${isSquad ? "SQUAD" : "TACTICS"}`}
        title={isSquad ? "SQUAD BUILDER" : "TACTICS DECK BUILDER"}
      >
        <Button onClick={() => onCreate(kind)}>
          <Plus size={16} />
          {isSquad ? "New squad" : "New deck"}
        </Button>
      </SectionHeading>
      <p className="page-intro">
        {isSquad
          ? "Name your squad, then add units from the catalog."
          : "Link a squad to unlock its Signature and trait tactics, then complete the deck."}{" "}
        Changes are saved automatically.
      </p>
      {!build ? (
        <div className="start-build">
          <div className="empty-icon">
            {isSquad ? <Blocks size={30} /> : <Command size={30} />}
          </div>
          <h2>Your next project starts here.</h2>
          <p>Create an empty build and set up your workspace.</p>
          <Button variant="primary" onClick={() => onCreate(kind)}>
            <Plus size={16} />
            {isSquad ? "Create a squad" : "Create a tactics deck"}
          </Button>
        </div>
      ) : (
        <div className="builder-layout">
          <div>
            <section
              className="force-context"
              aria-label={
                isSquad ? "Scenario and linked decks" : "Linked squad"
              }
            >
              <h2>
                {isSquad
                  ? "Scenario & tactics decks"
                  : "Build around your squad"}
              </h2>
              {isSquad ? (
                <>
                  <p>
                    The scenario sets your unit count (often 3 or 5). Factions
                    may be mixed. Check scenario-specific restrictions and
                    Carriers separately.
                  </p>
                  <div className="scenario-fields">
                    <label>
                      Scenario name (optional)
                      <input
                        className="text-input"
                        maxLength={200}
                        value={build.scenario?.name ?? ""}
                        onChange={(event) =>
                          onChange({
                            ...build,
                            scenario: {
                              name: event.target.value,
                              phases: build.scenario?.phases ?? 2,
                              unitCount: build.scenario?.unitCount,
                            },
                            updatedAt: new Date().toISOString(),
                          })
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
                            onChange({
                              ...build,
                              scenario: {
                                name: build.scenario?.name ?? "",
                                phases: build.scenario?.phases ?? 2,
                                unitCount:
                                  event.target.value === "" ? undefined : value,
                              },
                              updatedAt: new Date().toISOString(),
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
                            onChange({
                              ...build,
                              scenario: {
                                name: build.scenario?.name ?? "",
                                unitCount: build.scenario?.unitCount,
                                phases: value,
                              },
                              updatedAt: new Date().toISOString(),
                            });
                        }}
                      />
                    </label>
                  </div>
                  <p>
                    {requiredDeckSize(build)} tactics cards per linked deck.
                    Signature cards are optional; every selected card must be
                    eligible.
                  </p>
                  <div className="linked-build-actions">
                    {relatedDecks.map((deck) => (
                      <Button key={deck.id} onClick={() => onOpen(deck)}>
                        Open {deck.name}
                      </Button>
                    ))}
                    <Button onClick={() => onCreate("deck", build.id)}>
                      <Plus size={15} />
                      Create linked deck
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <label className="field-label" htmlFor="linked-squad">
                    Linked squad
                  </label>
                  <select
                    className="text-input"
                    id="linked-squad"
                    value={build.squadId ?? ""}
                    onChange={(event) =>
                      onChange({
                        ...build,
                        squadId: event.target.value || undefined,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                  >
                    <option value="">Choose a squad…</option>
                    {build.squadId && !squad && (
                      <option value={build.squadId}>
                        Missing squad — choose another
                      </option>
                    )}
                    {builds
                      .filter((item) => item.kind === "squad")
                      .map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                  {squad ? (
                    <>
                      <p>
                        {squad.entries
                          .map(
                            (entry) =>
                              `${entry.quantity}× ${cards.find((card) => card.id === entry.cardId)?.name ?? entry.cardId}`,
                          )
                          .join(" · ") || "This squad has no units yet."}
                      </p>
                      <p>
                        {squad.scenario?.phases ?? 2} phases · exactly{" "}
                        {requiredDeckSize(squad)} different tactics. Changes to
                        the squad immediately update eligibility; existing
                        selections are preserved and flagged.
                      </p>
                      <Button onClick={() => onOpen(squad)}>
                        Edit linked squad
                      </Button>
                    </>
                  ) : (
                    <p>
                      Choose or create a squad first. Tactics are unlocked by
                      its exact signature titles and traits.
                    </p>
                  )}
                  {!builds.some((item) => item.kind === "squad") && (
                    <Button onClick={() => onCreate("squad")}>
                      Create a squad
                    </Button>
                  )}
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
                </>
              )}
            </section>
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
