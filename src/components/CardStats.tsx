import { unitStatFields, unitStatFilters, unitStatValue, statFilterValue, type CardFilters, type UnitStatField } from "../domain/catalog";
import type { UnitCard } from "../domain/schemas";

export function CardStats({ card, filters, onFilter }: { card: UnitCard; filters: CardFilters; onFilter: (field: UnitStatField, value: string) => void }) {
  return <div className="card-stats" role="group" aria-label={`Stats for ${card.name}`}>
    {unitStatFields.map(field => {
      const value = unitStatValue(card,field);
      const filterValue = statFilterValue(value);
      const selected = filters[unitStatFilters[field]] === filterValue;
      return <button type="button" className={`card-stat${selected ? " is-filtered" : ""}`} key={field}
        aria-label={`Filter by ${field}: ${value ?? "not available"}`} aria-pressed={selected}
        title={`${selected ? "Remove filter" : "Filter by"} ${field}: ${value ?? "not available"}`}
        onClick={() => onFilter(field,selected ? "" : filterValue)}>
        <span>{field}</span><strong>{value ?? "—"}</strong>
      </button>;
    })}
  </div>;
}
