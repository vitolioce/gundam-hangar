import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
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
  useLocale();
  return (
    <div className="match-counter">
      <span>{localize(label.split(" — ")[0])}</span>
      <div>
        <button
          type="button"
          disabled={disabled || value <= 0}
          aria-label={t("matchunitcard.decrease.p0", { p0: localize(label) })}
          onClick={() => onChange(value - 1)}
        >
          <Minus size={13} />
        </button>
        <strong>{localize(value)}</strong>
        <button
          type="button"
          disabled={disabled || value >= max}
          aria-label={t("matchunitcard.increase.p0", { p0: localize(label) })}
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
  useLocale();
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
            {localize(unit.code ?? "CUSTOM UNIT")} · {localize(unit.vp)} {t("matchhistory.vp")}</small>
          <h3>{unit.name}</h3>
        </div>
        <span className="badge">
          {localize(active ? "ACTIVATING" : unit.deployed ? "ON BOARD" : "RESERVE")}
        </span>
      </div>
      <p className="match-unit-position">
        {t("matchunitcard.next")}{" "}
        <strong>
          {t("matchunitcard.phase")}{position.phase} {t("matchunitcard.tl")} {position.round}
        </strong>
        {position.phase > match.phases && <span> {t("matchunitcard.after.game.end")}</span>}
      </p>
      <MatchCounter
        label={t("activeunitcontrols.hp.p0", { p0: unit.name })}
        value={unit.hp}
        max={unit.maxHp}
        disabled={disabled || !unit.deployed}
        onChange={(value) => counter("hp", value)}
      />
      <small>
        {t("activeunitcontrols.maximum.hp")}{localize(unit.maxHp)}{t("matchunitcard.apply.final.damage.after.resolving.shields.and.effects")}</small>
      <div className="match-unit-actions">
        <Button
          variant={active ? "secondary" : "primary"}
          disabled={Boolean(issue)}
          title={localize(issue)}
          onClick={() => onAction({ type: "start", unitId: unit.id })}
        >
          <Play size={14} />
          {localize(unit.deployed ? "Activate" : "Deploy & activate")}
        </Button>
        {card && <Button onClick={() => onDetails(card)}>{t("buildsummary.card.details")}</Button>}
      </div>
      {unit.hp === 0 && unit.deployed && (
        <Button
          variant="danger"
          disabled={disabled}
          onClick={() => onDefeat(unit)}
        >
          {t("activeunitcontrols.confirm.defeat")}{localize(unit.vp)} {t("activeunitcontrols.vp.to")}{" "}
          {localize(unit.side === "me" ? "opponent" : "you")}
        </Button>
      )}
      <details className="match-unit-resources">
        <summary>{t("matchunitcard.energy.upgrades.status")}</summary>
        <div className="match-resource-grid">
          <MatchCounter
            label={t("activeunitcontrols.energy.p0", { p0: unit.name })}
            value={unit.energy}
            disabled={disabled}
            onChange={(value) => counter("energy", value)}
          />
          <MatchCounter
            label={t("activeunitcontrols.shield.upgrades.p0", { p0: unit.name })}
            value={unit.upgrades.shield}
            disabled={disabled}
            onChange={(value) => counter("shield", value)}
          />
          <MatchCounter
            label={t("activeunitcontrols.active.shields.p0", { p0: unit.name })}
            value={unit.shieldReady}
            max={unit.upgrades.shield}
            disabled={disabled}
            onChange={(value) => counter("shieldReady", value)}
          />
          <MatchCounter
            label={t("activeunitcontrols.speed.upgrades.p0", { p0: unit.name })}
            value={unit.upgrades.speed}
            disabled={disabled}
            onChange={(value) => counter("speed", value)}
          />
          <MatchCounter
            label={t("activeunitcontrols.strength.upgrades.p0", { p0: unit.name })}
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
              {localize(label)}
            </button>
          ))}
        </div>
        <p>
          {t("matchunitcard.remove.status.tokens.when.their.effects.resolve.shields.reactivate")}</p>
      </details>
      <details className="match-manual">
        <summary>{t("matchunitcard.timeline.correction.initial.stack")}</summary>
        <p>
          {t("matchunitcard.use.the.action.panel.to.pay.normal.tl.costs")}</p>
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
          {t("matchunitcard.on.the.battlefield.manual.correction")}</label>
        <p>
          {t("matchunitcard.use.this.for.blocked.deployment.or.explicit.card.effects")}</p>
        <div className="match-correction">
          <label>
            {t("battlecompanion.phase")}<input
              className="text-input"
              type="number"
              min={1}
              max={100}
              value={phase}
              onChange={(event) => setPhase(event.target.valueAsNumber)}
            />
          </label>
          <label>
            {t("matchunitcard.tl.round")}<input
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
            {t("matchunitcard.apply.correction")}</Button>
        </div>
        <Button
          disabled={disabled || match.activationCount > 0}
          onClick={() => onAction({ type: "stackUp", unitId: unit.id })}
        >
          <ArrowUp size={14} />
          {t("matchunitcard.earlier.in.initial.stack")}</Button>
      </details>
    </article>
  );
}
