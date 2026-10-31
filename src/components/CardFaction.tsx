import type { Card } from "../domain/schemas";
import { factionColor, factionKey, readableBadgeText, splitFactions } from "../domain/factions";
import { useFactionColors } from "./FactionColorsContext";

export function CardFaction({ card, selectedFaction = "", onFilter }: { card: Card; selectedFaction?: string; onFilter?: (faction: string) => void }) {
  const factions = splitFactions(card.faction);
  const colors = useFactionColors();
  return (
    <span className="card-factions">
      {factions.length ? factions.map(faction => {
        const color = factionColor(faction, colors);
        const selected = factionKey(selectedFaction) === factionKey(faction);
        if (onFilter) return <button type="button" key={factionKey(faction)} className={`card-faction faction-filter${selected ? " is-filtered" : ""}`} style={{ backgroundColor: color, color: readableBadgeText(color), borderColor: color }}
          aria-label={`Filter by faction: ${faction}`} aria-pressed={selected} title={`${selected ? "Remove filter" : "Filter by faction"}: ${faction}`}
          onClick={() => onFilter(selected ? "" : faction)}>{faction}</button>;
        return <span className="card-faction" key={factionKey(faction)} style={{ backgroundColor: color, color: readableBadgeText(color), borderColor: color }}>
          <span className="sr-only">Faction: </span>{faction}
        </span>;
      }) : <span className="card-faction card-faction-missing">Faction not specified</span>}
    </span>
  );
}
