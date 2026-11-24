import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import type { Card } from "../domain/schemas";
import { factionColor, factionKey, readableBadgeText } from "../domain/factions";
import { cardAffiliations } from "../domain/card-affiliations";
import { useFactionColors } from "./FactionColorsContext";

export function CardFaction({ card, selectedFaction = "", onFilter }: { card: Card; selectedFaction?: string; onFilter?: (faction: string) => void }) {
  useLocale();
  const factions = cardAffiliations(card);
  const colors = useFactionColors();
  return (
    <span className="card-factions">
      {factions.length ? factions.map(({name: faction, kind}) => {
        const color = factionColor(faction, colors);
        const selected = factionKey(selectedFaction) === factionKey(faction);
        const label = kind === "signature" ? "Signature Tag" : kind === "generic" ? "Card type" : kind === "trait" ? "Trait" : "Faction";
        const filterLabel = kind === "signature" ? "signature" : kind === "generic" ? "card type" : kind === "trait" ? "trait" : "faction";
        if (onFilter) return <button type="button" key={factionKey(faction)} className={`card-faction faction-filter${selected ? " is-filtered" : ""}`} style={{ backgroundColor: color, color: readableBadgeText(color), borderColor: color }}
          aria-label={t("cardfaction.filter.by.p0.p1", { p0: localize(filterLabel), p1: faction })} aria-pressed={selected} title={`${selected ? localize("Remove filter") : t("cardfaction.filter.by.p0", { p0: localize(filterLabel) })}: ${faction}`}
          onClick={() => onFilter(selected ? "" : faction)}>{faction}</button>;
        return <span className="card-faction" key={factionKey(faction)} style={{ backgroundColor: color, color: readableBadgeText(color), borderColor: color }}>
          <span className="sr-only">{localize(label)}: </span>{faction}
        </span>;
      }) : <span className="card-faction card-faction-missing">{t("cardfaction.faction.not.specified")}</span>}
    </span>
  );
}
