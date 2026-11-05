import { ChevronDown, Shield, SlidersHorizontal } from "lucide-react";
import { statusNames, sideName, type Match, type MatchAction, type MatchUnit } from "../domain/match";
import { MatchCounter } from "./MatchUnitCard";
import { Button } from "./ui";
import "../styles/active-unit-controls.css";

export default function ActiveUnitControls({ match, onAction, onDefeat }: {
  match: Match;
  onAction: (action: MatchAction) => void;
  onDefeat: (unit: MatchUnit) => void;
}) {
  const unit = match.units.find(item => item.id === match.active?.unitId);
  if (!unit) return null;
  const disabled = match.finished || Boolean(match.closedAt) || !unit.deployed;
  function counter(field: "hp" | "energy" | "shieldReady" | "shield" | "speed" | "strength", value: number) {
    if (!disabled) onAction({ type: "unitCounter", unitId: unit!.id, field, value });
  }
  return <section className="active-unit-controls" aria-label={`Active unit resources: ${unit.name}`}>
    <div className="active-unit-controls-heading"><div><span className="eyebrow">{sideName(unit.side)} · ACTIVE UNIT</span><h3>{unit.name}</h3></div><Shield size={21} aria-hidden="true" /></div>
    {!unit.deployed && <p className="active-unit-controls-note">This unit is in Reserve. Resource and status controls are unavailable.</p>}
    {(match.finished || match.closedAt) && <p className="active-unit-controls-note">This match is read-only.</p>}
    <div className="active-unit-counter-grid">
      <MatchCounter label={`HP — ${unit.name}`} value={unit.hp} max={unit.maxHp} disabled={disabled} onChange={value => counter("hp", value)} />
      <MatchCounter label={`Energy — ${unit.name}`} value={unit.energy} disabled={disabled} onChange={value => counter("energy", value)} />
      <MatchCounter label={`Active Shields — ${unit.name}`} value={unit.shieldReady} max={unit.upgrades.shield} disabled={disabled} onChange={value => counter("shieldReady", value)} />
    </div>
    <p className="active-unit-controls-note">Maximum HP {unit.maxHp}. Record final damage after resolving Shields and effects.</p>
    <div className="active-unit-statuses" role="group" aria-label={`Status effects — ${unit.name}`}>
      {Object.entries(statusNames).map(([status, label]) => <button type="button" key={status}
        aria-label={`${label} — ${unit.name}`} aria-pressed={unit.statuses.includes(status as keyof typeof statusNames)} disabled={disabled}
        onClick={() => { if (!disabled) onAction({ type: "status", unitId: unit.id, status: status as keyof typeof statusNames }); }}>
        {label}
      </button>)}
    </div>
    {unit.hp === 0 && unit.deployed && <Button variant="danger" disabled={disabled} onClick={() => { if (!disabled) onDefeat(unit); }}>
      Confirm defeat · {unit.vp} VP to {unit.side === "me" ? "opponent" : "you"}
    </Button>}
    <details className="active-unit-upgrades">
      <summary><SlidersHorizontal size={16} aria-hidden="true" /><span>Upgrade counters</span><ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="active-unit-counter-grid">
        <MatchCounter label={`Shield upgrades — ${unit.name}`} value={unit.upgrades.shield} disabled={disabled} onChange={value => counter("shield", value)} />
        <MatchCounter label={`Speed upgrades — ${unit.name}`} value={unit.upgrades.speed} disabled={disabled} onChange={value => counter("speed", value)} />
        <MatchCounter label={`Strength upgrades — ${unit.name}`} value={unit.upgrades.strength} disabled={disabled} onChange={value => counter("strength", value)} />
      </div>
    </details>
  </section>;
}
