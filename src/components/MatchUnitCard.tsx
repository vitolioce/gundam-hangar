import { useEffect, useState } from "react";
import { ArrowUp, Minus, Play, Plus } from "lucide-react";
import {
  positionAt,
  sideName,
  startIssue,
  statusNames,
  type Match,
  type MatchAction,
  type MatchUnit,
} from "../domain/match";
import type { Card } from "../domain/schemas";
import { Button } from "./ui";

export function MatchCounter({
  label,
  value,
  max = 9999,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="match-counter">
      <span>{label.split(" — ")[0]}</span>
      <div>
        <button
          type="button"
          disabled={disabled || value <= 0}
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(value - 1)}
        >
          <Minus size={13} />
        </button>
        <strong>{value}</strong>
        <button
          type="button"
          disabled={disabled || value >= max}
          aria-label={`Increase ${label}`}
          onClick={() => onChange(value + 1)}
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}
export default function MatchUnitCard({
  unit,
  match,
  card,
  onAction,
  onDefeat,
  onDetails,
}: {
  unit: MatchUnit;
  match: Match;
  card?: Card;
  onAction: (action: MatchAction) => void;
  onDefeat: (unit: MatchUnit) => void;
  onDetails: (card: Card) => void;
}) {
  const position = positionAt(unit.nextTick);
  const [phase, setPhase] = useState(position.phase),
    [round, setRound] = useState(position.round);
  useEffect(() => {
    const pos = positionAt(unit.nextTick);
    setPhase(pos.phase);
    setRound(pos.round);
  }, [unit.nextTick]);
  const active = match.active?.unitId === unit.id;
  const issue = startIssue(match, unit);
  const disabled = match.finished;
  const counter = (
    field: "hp" | "energy" | "shield" | "shieldReady" | "speed" | "strength",
    value: number,
  ) => onAction({ type: "unitCounter", unitId: unit.id, field, value });
  return (
    <article
      className={`match-unit ${active ? "is-active" : ""}`}
      aria-label={`${sideName(unit.side)}: ${unit.name}`}
    >
      <div className="match-unit-heading">
        <div>
          <small className="eyebrow">
            {unit.code ?? "CUSTOM UNIT"} · {unit.vp} VP
          </small>
          <h3>{unit.name}</h3>
        </div>
        <span className="badge">
          {active ? "ACTIVATING" : unit.deployed ? "ON BOARD" : "RESERVE"}
        </span>
      </div>
      <p className="match-unit-position">
        Next:{" "}
        <strong>
          phase {position.phase} · TL {position.round}
        </strong>
        {position.phase > match.phases && <span> · after game end</span>}
      </p>
      <MatchCounter
        label={`HP — ${unit.name}`}
        value={unit.hp}
        max={unit.maxHp}
        disabled={disabled || !unit.deployed}
        onChange={(value) => counter("hp", value)}
      />
      <small>
        Maximum HP {unit.maxHp}. Apply final damage after resolving Shields and
        effects.
      </small>
      <div className="match-unit-actions">
        <Button
          variant={active ? "secondary" : "primary"}
          disabled={Boolean(issue)}
          title={issue}
          onClick={() => onAction({ type: "start", unitId: unit.id })}
        >
          <Play size={14} />
          {unit.deployed ? "Activate" : "Deploy & activate"}
        </Button>
        {card && <Button onClick={() => onDetails(card)}>Card details</Button>}
      </div>
      {unit.hp === 0 && unit.deployed && (
        <Button
          variant="danger"
          disabled={disabled}
          onClick={() => onDefeat(unit)}
        >
          Confirm defeat · {unit.vp} VP to{" "}
          {unit.side === "me" ? "opponent" : "you"}
        </Button>
      )}
      <details className="match-unit-resources">
        <summary>Energy, Upgrades & status</summary>
        <div className="match-resource-grid">
          <MatchCounter
            label={`Energy — ${unit.name}`}
            value={unit.energy}
            disabled={disabled}
            onChange={(value) => counter("energy", value)}
          />
          <MatchCounter
            label={`Shield upgrades — ${unit.name}`}
            value={unit.upgrades.shield}
            disabled={disabled}
            onChange={(value) => counter("shield", value)}
          />
          <MatchCounter
            label={`Active Shields — ${unit.name}`}
            value={unit.shieldReady}
            max={unit.upgrades.shield}
            disabled={disabled}
            onChange={(value) => counter("shieldReady", value)}
          />
          <MatchCounter
            label={`Speed upgrades — ${unit.name}`}
            value={unit.upgrades.speed}
            disabled={disabled}
            onChange={(value) => counter("speed", value)}
          />
          <MatchCounter
            label={`Strength upgrades — ${unit.name}`}
            value={unit.upgrades.strength}
            disabled={disabled}
            onChange={(value) => counter("strength", value)}
          />
        </div>
        <div className="match-statuses">
          {Object.entries(statusNames).map(([status, label]) => (
            <button
              type="button"
              key={status}
              aria-pressed={unit.statuses.includes(
                status as keyof typeof statusNames,
              )}
              disabled={disabled || !unit.deployed}
              onClick={() =>
                onAction({
                  type: "status",
                  unitId: unit.id,
                  status: status as keyof typeof statusNames,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        <p>
          Remove status tokens when their effects resolve. Shields reactivate
          when this unit starts an activation.
        </p>
      </details>
      <details className="match-manual">
        <summary>Timeline correction & initial stack</summary>
        <p>
          Use the action panel to pay normal TL costs. This correction is for
          card effects or recording mistakes; it moves the token to the bottom
          of its allied stack.
        </p>
        <label className="availability-toggle">
          <input
            type="checkbox"
            checked={unit.deployed}
            disabled={disabled}
            onChange={(event) =>
              onAction({
                type: "deployment",
                unitId: unit.id,
                deployed: event.target.checked,
              })
            }
          />
          On the battlefield (manual correction)
        </label>
        <p>
          Use this for blocked deployment or explicit card effects. It does not
          award VP or pay TL. For a destroyed unit, use Confirm defeat.
        </p>
        <div className="match-correction">
          <label>
            Phase
            <input
              className="text-input"
              type="number"
              min={1}
              max={100}
              value={phase}
              onChange={(event) => setPhase(event.target.valueAsNumber)}
            />
          </label>
          <label>
            TL round
            <input
              className="text-input"
              type="number"
              min={1}
              max={10}
              value={round}
              onChange={(event) => setRound(event.target.valueAsNumber)}
            />
          </label>
          <Button
            disabled={disabled || Boolean(match.active)}
            onClick={() =>
              onAction({
                type: "correctTimeline",
                unitId: unit.id,
                phase,
                round,
              })
            }
          >
            Apply correction
          </Button>
        </div>
        <Button
          disabled={disabled || match.activationCount > 0}
          onClick={() => onAction({ type: "stackUp", unitId: unit.id })}
        >
          <ArrowUp size={14} />
          Earlier in initial stack
        </Button>
      </details>
    </article>
  );
}
