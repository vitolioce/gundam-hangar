import type { Card } from "../domain/schemas";
import { factionColor, factionKey, readableBadgeText, splitFactions } from "../domain/factions";
import { useFactionColors } from "./FactionColorsContext";

export function CardFaction({ card }: { card: Card }) {
  const factions = splitFactions(card.faction);
  const colors = useFactionColors();
  return (
    <span className="card-factions">
      {factions.length ? factions.map(faction => {
        const color = factionColor(faction, colors);
        return <span className="card-faction" key={factionKey(faction)} style={{ backgroundColor: color, color: readableBadgeText(color), borderColor: color }}>
          <span className="sr-only">Faction: </span>{faction}
        </span>;
      }) : <span className="card-faction card-faction-missing">Faction not specified</span>}
    </span>
  );
}
