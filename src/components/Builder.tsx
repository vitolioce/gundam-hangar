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
import { setQuantity, totalCards, makeArchive } from "../domain/builds";
import { validateBuild } from "../domain/rules";
import { downloadJson } from "../lib/files";
import { CatalogBrowser } from "./Catalog";
import { CardFaction } from "./CardFaction";
import { Button, SectionHeading } from "./ui";

export default function Builder({
  kind,
  build,
  cards,
  onChange,
  onCreate,
  onGuide,
  onDetails,
}: {
  kind: BuildKind;
  build?: Build;
  cards: Card[];
  onChange: (build: Build) => void;
  onCreate: (kind: BuildKind) => void;
  onGuide: () => void;
  onDetails: (card: Card) => void;
}) {
  const isSquad = kind === "squad";
  const [name, setName] = useState(build?.name ?? "");
  const issues = build ? validateBuild(build, cards) : [];
  function add(card: Card) {
    if (!build) return;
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
          : "Name your deck, then add tactics from the catalog."}{" "}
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
            <div className="panel-title">
              <span className="eyebrow">
                {isSquad ? "AVAILABLE UNITS" : "AVAILABLE TACTICS"}
              </span>
              <span className="live-dot" />
            </div>
            <CatalogBrowser
              compact
              cards={cards}
              kind={isSquad ? "unit" : "tactics"}
              onDetails={onDetails}
              onAdd={add}
              onGuide={onGuide}
            />
          </div>
          <aside className="build-panel">
            <div className="panel-title">
              <span className="eyebrow">
                YOUR {isSquad ? "SQUAD" : "SELECTION"}
              </span>
              <span className="badge">DRAFT</span>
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
              <strong>{String(totalCards(build)).padStart(2, "0")}</strong>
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
                          disabled={entry.quantity >= 9999}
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
            </div>
            <Button
              className="w-full"
              onClick={() =>
                downloadJson(makeArchive([build]), `hangar-${kind}.json`)
              }
            >
              <Download size={16} />
              Export JSON
            </Button>
          </aside>
        </div>
      )}
    </>
  );
}
