import { unitStatFields, unitStatFilters, unitStatValue, statFilterValue, type CardFilters, type UnitStatField } from "../domain/catalog";
import type { UnitCard } from "../domain/schemas";

export function CardStats({ card, filters, onFilter }: { card: UnitCard; filters: CardFilters; onFilter: (field: UnitStatField, value: string) => void }) {
  return <div className="card-stats" role="group" aria-label={`Statistiche di ${card.name}`}>
    {unitStatFields.map(field => {
      const value = unitStatValue(card,field);
      const filterValue = statFilterValue(value);
      const selected = filters[unitStatFilters[field]] === filterValue;
      return <button type="button" className={`card-stat${selected ? " is-filtered" : ""}`} key={field}
        aria-label={`Filtra per ${field}: ${value ?? "non disponibile"}`} aria-pressed={selected}
        title={`${selected ? "Rimuovi filtro" : "Filtra per"} ${field}: ${value ?? "non disponibile"}`}
        onClick={() => onFilter(field,selected ? "" : filterValue)}>
        <span>{field}</span><strong>{value ?? "—"}</strong>
      </button>;
    })}
  </div>;
}
