import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { unitStatFields, unitStatFilters, unitStatValue, statFilterValue, type CardFilters, type UnitStatField } from "../domain/catalog";
import type { UnitCard } from "../domain/schemas";
import { useWorkspacePresentation } from "./WorkspacePresentation";

export function CardStats({ card, filters, onFilter }: { card: UnitCard; filters: CardFilters; onFilter: (field: UnitStatField, value: string) => void }) {
  useLocale();
  const { modern } = useWorkspacePresentation();
  return <div className="card-stats" role="group" aria-label={t("buildsummary.stats.for.p0", { p0: card.name })}>
    {unitStatFields.map(field => {
      const value = unitStatValue(card,field);
      const filterValue = statFilterValue(value);
      const selected = filters[unitStatFilters[field]] === filterValue;
      return <button type="button" className={`card-stat${selected ? " is-filtered" : ""}`} key={field}
        aria-label={localize(modern ? undefined : t("cardfaction.filter.by.p0.p1", { p0: localize(field), p1: value ?? localize("not available") }))} aria-pressed={selected}
        title={`${localize(selected ? "Remove filter" : "Filter by")} ${localize(field)}: ${value ?? localize("not available")}`}
        onClick={() => onFilter(field,selected ? "" : filterValue)}>
        <span>{localize(field)}</span>{localize(modern && " ")}<strong>{localize(value ?? "—")}</strong>
        {modern && <span className="sr-only">{localize(value === null ? " not available, filter results" : ", filter results")}</span>}
      </button>;
    })}
  </div>;
}
