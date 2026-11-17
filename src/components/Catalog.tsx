import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useId, useRef, useState } from "react";
import { unitComponentFor } from "../data/unit-components";
import { ArrowRight, Check, ChevronDown, Filter, Grid2X2, List, Plus, Search, X } from "lucide-react";
import { emptyFilters, filterCards, filterOptions, MISSING_STAT, statFilterOptions, tacticsTypeOptions, unitStatFields, unitStatFilters, unitStatValue, type CardFilters } from "../domain/catalog";
import type { Card } from "../domain/schemas";
import { Button, Dialog, EmptyState, ExternalLink, SectionHeading } from "./ui";
import { CardArtwork, CardImageDetails } from "./CardArtwork";
import { CardFaction } from "./CardFaction";
import TacticsEffect from "./TacticsEffect";
import { CardStats } from "./CardStats";
import { unitTactics } from "../domain/rules";
import { isGenericTactic, signatureTitle } from "../domain/card-affiliations";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import "../styles/catalog-workspace.css";

function imageOnlyData(card: Card): boolean {
  return Boolean(card.dataWarnings?.length) && card.dataWarnings!.every(note =>
    /card image/i.test(note) && /transcribed/i.test(note),
  );
}

function CardFlags({ card, provenance = false }: { card: Card; provenance?: boolean }) {
  if (!card.locallyEdited && card.source.kind !== "personal" && card.source.kind !== "community-wiki" &&
      !card.isDemo && !(provenance && card.source.verifiedAgainstOfficial) &&
      !(card.dataWarnings?.length && !isGenericTactic(card))) return null;
  return (
    <div className="card-flags">
      {card.locallyEdited && <span className="badge badge-warning">LOCAL EDIT</span>}
      {card.source.kind === "personal" && <span className="badge">CUSTOM DATA</span>}
      {provenance && card.source.verifiedAgainstOfficial === true && (
        <span className="badge">{card.source.kind === "official" && !card.locallyEdited ? "BANDAI SOURCE" : "VERIFIED BY EDITOR"}</span>
      )}
      {card.source.kind === "community-wiki" && <span className="badge badge-warning">WIKI · UNVERIFIED</span>}
      {card.isDemo && <span className="badge badge-warning">{card.source.kind === "community-wiki" ? "DEMO (WIKI)" : "DEMO"}</span>}
      {!!card.dataWarnings?.length && !isGenericTactic(card) && (
        <span className="card-data-note">{imageOnlyData(card) ? "Image-only values" : "Data notes available"}</span>
      )}
    </div>
  );
}

export function CardDetails({
  card, onClose, onAdd, addIssue, catalog = [], onRelatedDetails, onBackToUnit,
}: {
  card: Card;
  onClose: () => void;
  onAdd?: (card: Card) => void;
  addIssue?: string;
  catalog?: Card[];
  onRelatedDetails?: (card: Card) => void;
  onBackToUnit?: () => void;
}) {
  const { modern } = useWorkspacePresentation();
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!modern) return;
    const dialog = content.current?.closest("dialog");
    dialog?.scrollTo(0, 0);
    dialog?.querySelector<HTMLButtonElement>(".modal-heading button")?.focus({ preventScroll: true });
  }, [card.id, modern]);
  const related = unitTactics(card, catalog);
  const relatedUnits = modern && card.kind === "tactics" ? catalog.filter(unit => {
    if (unit.kind !== "unit") return false;
    const { exclusive, shared } = unitTactics(unit, catalog);
    return [...exclusive, ...shared].some(tactic => tactic.id === card.id);
  }) : [];
  const effectText = card.kind === "tactics" ? tacticsEffectText(card.text) : card.text;
  const component = card.kind === "unit" ? unitComponentFor(card.code) : undefined;
  const type = card.kind === "tactics" ? card.metadata?.Type : undefined;
  return (
    <Dialog title={card.name} onClose={onClose}>
      <div className="card-detail-workspace" ref={content} key={card.id}>
      {onBackToUnit && <Button onClick={onBackToUnit}>{modern ? "Back to previous card" : "Back to unit"}</Button>}
      <div className="detail-type">
        <span className="badge">{card.kind === "unit" ? "UNIT CARD" : "TACTICS CARD"}</span>
        <span className="mono">{card.code ?? "Code not transcribed"}</span>
        {type && <span className="card-type-label">{type}</span>}
      </div>
      <CardFaction card={card} />
      {onAdd && <div className="card-detail-add">
        <Button variant="primary" disabled={Boolean(addIssue)} title={addIssue} onClick={() => onAdd(card)}>
          <Plus size={16} />Add to builder
        </Button>
        {addIssue && <p className="card-add-explanation">{addIssue}</p>}
      </div>}
      {card.kind === "unit" && (
        <section className="detail-gameplay-section" aria-label="Unit statistics">
          <h3>Stats</h3>
          {Object.keys(card.stats).length ? <dl className="details-grid detail-stat-grid">
            {Object.entries(card.stats).map(([key, value]) => <div key={key}>
              <dt>{key}</dt><dd>{value ?? "Not transcribed"}</dd>
            </div>)}
          </dl> : <p>Read the original image for this unit’s statistics.</p>}
        </section>
      )}
      <section className="detail-gameplay-section" aria-label="Card effect and text">
        <h3>{card.source.kind === "community-wiki" && !card.locallyEdited
          ? card.kind === "unit" ? "Wiki description" : "Effect reported by the wiki"
          : card.kind === "tactics" ? "Card effect" : "Card text"}</h3>
        <p className="whitespace-pre-wrap">{effectText ?? "Read the original card image for the complete text."}</p>
        {card.kind === "tactics" && card.timing && <p className="detail-timing"><strong>Timing:</strong> {card.timing}</p>}
      </section>
      {(["attack", "ability"] as const).map(category => {
        const sections = card.sections?.filter(section => section.category === category) ?? [];
        return sections.length > 0 && <section className="detail-gameplay-section" key={category}>
          <h3>{category === "attack" ? "Weapons and attacks" : "Abilities"}</h3>
          {sections.map((section, index) => <details className="card-section" key={`${section.name}-${index}`} open={!modern}>
            <summary>{section.name}</summary><p>{section.text ?? "Read the original image for these values."}</p>
          </details>)}
        </section>;
      })}
      {component && <section className="detail-gameplay-section card-component" aria-label="Included component">
        <h3>Included component</h3>
        <div className="card-component-layout">
          <a href={component.image} target="_blank" rel="noreferrer"
            aria-label={`Open full-size ${component.name} card in a new tab`}>
            <img src={component.image} width={component.width} height={component.height}
              loading="lazy" decoding="async" alt="" />
            <span>Open full-size card</span>
          </a>
          <div>
            <h4>{component.name}</h4>
            <p className="card-component-meta">{component.kind} · {component.code}</p>
            <p>{component.effect}</p>
            {component.kind === "Remote Weapon System" && <p>
              HP 1 · VP 2. Returns to {card.name.split(" (")[0]}’s supply when the RWS or its unit is defeated.
            </p>}
          </div>
        </div>
      </section>}
      <section className="detail-gameplay-section card-original-section" aria-label="Original card image">
        <h3>Original card</h3>
        {imageOnlyData(card) && <p className="image-values-notice">Some costs and values are available only in this image.</p>}
        <CardImageDetails card={card} />
      </section>
      {card.kind === "unit" && <section className="unit-tactics detail-section" aria-label="Tactics associated with this unit">
        <h3>Exclusive Signature tactics</h3>
        <p>These cards require this exact signature title. Add this unit to your squad to unlock them in the builder.</p>
        {related.exclusive.length ? <div className="unit-tactics-grid">{related.exclusive.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/><strong>{tactic.name}</strong><small>{tactic.code}</small>
          {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>View {tactic.name}</Button>}
        </article>)}</div> : <p>No matching Signature tactics in this catalog.</p>}
        {!!related.shared.length && <section className="shared-tactics" aria-label="Shared faction and trait tactics"><h3>Shared faction and trait tactics ({related.shared.length})</h3><p>These cards match this unit’s factions or traits. Check each card’s effect for targeting restrictions. Generic tactics are also available in the builder.</p><div className="unit-tactics-grid">{related.shared.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/><strong>{tactic.name}</strong><small>{tactic.code}</small>
          <CardFaction card={tactic}/>
          {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>View {tactic.name}</Button>}
        </article>)}</div></section>}
        {!!related.factionSignatures.length && <section className="shared-tactics" aria-label="Other Signature tactics in these factions"><h3>Other Signature tactics in these factions ({related.factionSignatures.length})</h3><p>These cards appear under the same faction filters, but this unit does not unlock them. Add a unit with the required Signature Tag to your squad.</p><div className="unit-tactics-grid">{related.factionSignatures.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/><strong>{tactic.name}</strong><small>{tactic.code}</small>
          <CardFaction card={tactic}/>
          <p>Requires Signature Tag: {signatureTitle(tactic)}</p>
          {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>View {tactic.name}</Button>}
        </article>)}</div></section>}
      </section>}
      {relatedUnits.length > 0 && <section className="detail-gameplay-section next-related-units">
        <h3>{signatureTitle(card) ? "Units with this Signature" : "Units with matching faction or traits"}</h3>
        {!signatureTitle(card) && <p>Check the card effect for targeting restrictions.</p>}
        {relatedUnits.map(unit => <Button key={unit.id} onClick={() => onRelatedDetails?.(unit)} disabled={!onRelatedDetails}>
          {unit.name} · {unit.code}<ArrowRight size={15} aria-hidden="true" />
        </Button>)}
      </section>}
      <details className="card-reference-details">
        <summary>Source, data notes & card information<ChevronDown size={17} aria-hidden="true" /></summary>
        <CardFlags card={card} provenance />
        {card.locallyEdited ? <p className="source-caution">Card edited in the local panel. Its source is a reference; this edit does not certify official data or rules.</p>
          : card.source.kind === "community-wiki" && <p className="source-caution">Community wiki transcription, not yet checked against the official card. Source names, values, and typos are preserved.</p>}
        {!!card.dataWarnings?.length && <div className="card-source-notes">
          <strong>Source warnings</strong>
          <ul>{card.dataWarnings.map(note => <li key={note}>{note}</li>)}</ul>
        </div>}
        <dl className="details-grid">
          {[["Series", card.series], ["Set", card.set]].map(([label, value]) => <div key={label}>
            <dt>{label}</dt><dd>{value ?? "Not transcribed"}</dd>
          </div>)}
        </dl>
        {!!Object.keys(card.metadata ?? {}).length && <section className="detail-section">
          <h3>{card.source.kind === "community-wiki" && !card.locallyEdited ? "Information from the wiki" : "Card information"}</h3>
          <dl className="details-grid">{Object.entries(card.metadata ?? {}).filter(([key]) => key !== "Signature Tag").map(([key, value]) => <div key={key}>
            <dt>{key}</dt><dd className="whitespace-pre-wrap">{value ?? "Not available"}</dd>
          </div>)}</dl>
        </section>}
        <div className="source-box">
          <span className="eyebrow">TRANSCRIPTION SOURCE</span>
          <ExternalLink href={card.source.url}>{card.source.title}</ExternalLink>
          <small>Checked on {card.source.checkedAt}. Source recorded locally; HANGAR does not run online verification.</small>
          {card.source.attribution && <small>{card.source.attribution}</small>}
          {card.source.historyUrl && <ExternalLink href={card.source.historyUrl}>Page authors and revision history</ExternalLink>}
          {card.source.license && <ExternalLink href={card.source.license.url}>{card.source.license.name}</ExternalLink>}
        </div>
      </details>
      </div>
    </Dialog>
  );
}
function setLabel(set: string) {
  return set.match(/\[([A-Z]+\d+)\]$/)?.[1] ?? set;
}

export function CatalogBrowser({
  cards,
  kind,
  onDetails,
  onAdd,
  onGuide,
  compact = false,
  getAddIssue,
  getCardNote,
  getSelectedQuantity,
  catalogContext = cards,
  filters: controlledFilters,
  onFiltersChange,
}: {
  cards: Card[];
  kind: Card["kind"];
  onDetails: (card: Card) => void;
  onAdd?: (card: Card) => void;
  onGuide: () => void;
  compact?: boolean;
  getAddIssue?: (card: Card) => string | undefined;
  getCardNote?: (card: Card) => string;
  getSelectedQuantity?: (card: Card) => number;
  catalogContext?: Card[];
  filters?: CardFilters;
  onFiltersChange?: (filters: CardFilters) => void;
}) {
  const { modern } = useWorkspacePresentation();
  const [localFilters, setLocalFilters] = useState(emptyFilters);
  const compactFilters = useMediaQuery("(max-width: 700px)");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [chosenLayout, setChosenLayout] = useState<"cards" | "list" | null>(null);
  const layout = chosenLayout ?? (modern || compactFilters ? "list" : "cards");
  const filters = controlledFilters ?? localFilters;
  const setFilters = onFiltersChange ?? setLocalFilters;
  const id = useId();
  const relevant = cards.filter((card) => card.kind === kind);
  const filtered = filterCards(relevant, filters, catalogContext);
  const hiddenSets = filters.hiddenSets ?? [];
  const setOptions = onAdd ? filterOptions(catalogContext, "set") : [];
  const activeFilterCount = Object.entries(filters).filter(([key, value]) =>
    key !== "query" && (Array.isArray(value) ? value.length > 0 : Boolean(value)),
  ).length;
  const active = Boolean(filters.query) || activeFilterCount > 0;
  const filterLabels = {
    series: "Series",
    faction: kind === "unit" ? "Faction, signature or trait" : "Faction or signature",
    set: "Set",
  };
  const removableFilters = [
    { key: "series", label: filters.series },
    { key: "faction", label: filters.faction },
    { key: "set", label: filters.set && setLabel(filters.set) },
    { key: "tacticsType", label: filters.tacticsType },
    ...unitStatFields.map(field => {
      const key = unitStatFilters[field];
      const value = filters[key];
      return { key, label: value && `${field} ${value === MISSING_STAT ? "N/A" : value}` };
    }),
  ] as const;
  return (
    <div className={`catalog-browser catalog-workspace${compact ? " compact" : ""} layout-${layout}`}>
      {relevant.some((card) => card.source.kind === "community-wiki") && (
        <div className="catalog-source-notice">
          <span>CATALOG SOURCES</span>
          <p>
            Cards marked “BANDAI SOURCE” come from the official web details. Other wiki transcriptions remain unverified. Demo variants and missing data are flagged in the details.
          </p>
          <button className="text-link" onClick={onGuide}>
            Sources and limitations
            <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="catalog-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">Search cards</span>
          <input
            value={filters.query}
            onChange={(event) =>
              setFilters({ ...filters, query: event.target.value })
            }
            placeholder={modern ? "Search cards…" : "Search name, code, or text…"}
          />
        </label>
          <button type="button" className="catalog-filter-toggle" aria-expanded={filtersExpanded}
            aria-controls={`${id}-filters`} onClick={() => setFiltersExpanded(previous => !previous)}>
            <Filter size={17} />
            <span>Filters</span>
            {activeFilterCount > 0 && <span className="catalog-filter-badge">{activeFilterCount}<span className="sr-only"> active</span></span>}
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          <div id={`${id}-filters`} className="catalog-filter-fields" hidden={!filtersExpanded}>
        {(["series", "faction", "set"] as const).map((field) => (
          <label
            className="filter-select"
            key={field}
            htmlFor={`${id}-${field}`}
          >
            <span className="catalog-filter-label">{filterLabels[field]}</span>
            <select
              id={`${id}-${field}`}
              value={filters[field]}
              onChange={(event) =>
                setFilters({ ...filters, [field]: event.target.value })
              }
            >
              <option value="">
                {field === "series"
                  ? "All series"
                  : field === "faction"
                    ? "Any"
                    : "All sets"}
              </option>
              {filterOptions(relevant, field, catalogContext).filter(value => field !== "set" || !hiddenSets.includes(value)).map((value) => (
                <option key={value} value={value} title={value}>{field === "set" ? setLabel(value) : value}</option>
              ))}
            </select>
          </label>
        ))}
        {kind === "tactics" && (
          <label className="filter-select">
            <span className="catalog-filter-label">Tactics type</span>
            <select
              value={filters.tacticsType ?? ""}
              onChange={(event) =>
                setFilters({ ...filters, tacticsType: event.target.value })
              }
            >
              <option value="">All types</option>
              {tacticsTypeOptions(relevant)
                .map((type) => (
                  <option key={type}>{type}</option>
                ))}
            </select>
          </label>
        )}
        {kind === "unit" && <div className="unit-stat-filters" role="group" aria-label="Stat filters">
          <span className="stat-filter-heading">Stats</span>
          {unitStatFields.map(field => <label className="filter-select stat-filter-select" key={field}>
            <span>{field}</span>
            <select value={filters[unitStatFilters[field]]} onChange={event => setFilters({ ...filters, [unitStatFilters[field]]: event.target.value })}>
              <option value="">Any</option>
              {statFilterOptions(relevant,field).map(value => <option value={value} key={value} title={value === MISSING_STAT ? "Not available" : value}>{value === MISSING_STAT ? "N/A" : value}</option>)}
            </select>
          </label>)}
        </div>}
        {setOptions.length > 0 && <fieldset className="catalog-hidden-sets">
          <legend>Hide sets</legend>
          {setOptions.map(set => <label key={set} title={set}>
            <input type="checkbox" aria-label={`Hide ${set}`} checked={hiddenSets.includes(set)} onChange={event => {
              const next = event.target.checked ? [...hiddenSets, set] : hiddenSets.filter(value => value !== set);
              setFilters({ ...filters, hiddenSets: next, set: next.includes(filters.set) ? "" : filters.set });
            }} />
            {setLabel(set)}
          </label>)}
        </fieldset>}
          </div>
        {!filtersExpanded && hiddenSets.length > 0 && <div className="catalog-hidden-summary" role="group" aria-label="Hidden sets">
          <span>Hidden sets</span>
          {hiddenSets.map(set => <button type="button" key={set} aria-label={`Show ${set}`}
            title={`Show ${set}`} onClick={() => setFilters({ ...filters, hiddenSets: hiddenSets.filter(value => value !== set) })}>
            {setLabel(set)} <X size={14} aria-hidden="true" />
          </button>)}
        </div>}
      </div>
      {modern && removableFilters.some(filter => filter.label) && <div className="next-active-filters" role="group" aria-label="Active filters">
        {removableFilters.map(({ key, label }) => label && <button type="button" key={key}
          aria-label={`Remove filter: ${label}`} onClick={() => setFilters({ ...filters, [key]: "" })}>
          {label}<X size={14} aria-hidden="true" />
        </button>)}
      </div>}
      <div className="catalog-count">
        <span aria-live={modern ? "polite" : undefined}>
          {filtered.length} {kind === "unit" ? "Unit Cards" : "Tactics Cards"}
        </span>
        {active && (
          <button
            className="text-link"
            onClick={() => setFilters(emptyFilters)}
          >
            Clear filters
          </button>
        )}
        <div className="catalog-layout-switch" role="group" aria-label="Card layout">
          <button type="button" aria-label={modern ? "Cards grid view" : "Card grid view"} aria-pressed={layout === "cards"} onClick={() => setChosenLayout("cards")}>
            <Grid2X2 size={16} /><span>Cards</span>
          </button>
          <button type="button" aria-label="Compact list view" aria-pressed={layout === "list"} onClick={() => setChosenLayout("list")}>
            <List size={17} /><span>Compact</span>
          </button>
        </div>
      </div>
      {filtered.length ? (
        <div className="card-grid">
          {filtered.map((card) => {
            const quantity = getSelectedQuantity?.(card) ?? 0;
            const issue = getAddIssue?.(card);
            const note = getCardNote?.(card);
            return (
            <article className={`catalog-card${quantity > 0 ? " is-selected" : ""}`} key={card.id}>
              <button
                className="card-detail-button"
                onClick={() => onDetails(card)}
              >
                <h3>{card.name}</h3>
                <CardArtwork card={card} />
                {card.code && <span className="eyebrow card-code">{card.code}</span>}
                {card.series && <p>{card.series}</p>}
              </button>
              <div className="catalog-card-content">
              {quantity > 0 && <span className="catalog-selected"><Check size={14} />Selected{quantity > 1 ? ` · ${quantity}` : ""}</span>}
              <CardFaction card={card} selectedFaction={filters.faction} onFilter={faction => setFilters({...filters,faction})}/>
              {card.kind === "unit" && <CardStats card={card} filters={filters} onFilter={(field,value) => setFilters({ ...filters, [unitStatFilters[field]]: value })} />}
              {card.kind === "tactics" && <div className="tactics-card-summary">
                {card.metadata?.Type && <span className="card-type-label">{card.metadata.Type}</span>}
                <TacticsEffect text={card.text} />
              </div>}
              <div className="catalog-card-actions">
              <button type="button" className="text-link card-details-link" aria-label={`Details for ${card.name}`} onClick={() => onDetails(card)}>
                Details <ArrowRight size={15}/>
              </button>
              {onAdd && (
                <Button disabled={Boolean(issue)} title={issue} onClick={() => onAdd(card)}>
                  {quantity > 0 && issue ? <Check size={15} /> : <Plus size={15} />}
                  {quantity > 0 && issue ? "Selected" : quantity > 0 ? "Add another" : "Add"}
                </Button>
              )}
              </div>
              {note && <p className="card-rule-note">{note}</p>}
              {issue && issue !== note && !(quantity > 0 && /one copy/i.test(issue)) && <p className="card-rule-note error-text">{issue}</p>}
              <CardFlags card={card} />
              </div>
            </article>
          );})}
        </div>
      ) : (
        <EmptyState
          title={
            relevant.length
              ? "No matching cards"
              : "The catalog is being prepared"
          }
          description={
            relevant.length
              ? "Try a different term or change the filters to find a card."
              : `There are no ${kind === "unit" ? "Unit Cards" : "Tactics Cards"} in this local catalog yet.`
          }
        >
          {active && (
            <Button onClick={() => setFilters(emptyFilters)}>
              Clear filters
            </Button>
          )}
          <Button onClick={onGuide}>
            Data and sources
            <ArrowRight size={15} />
          </Button>
        </EmptyState>
      )}
    </div>
  );
}
export default function Catalog({
  kind,
  ...props
}: Omit<Parameters<typeof CatalogBrowser>[0], "compact">) {
  const { modern } = useWorkspacePresentation();
  const [filters, setFilters] = useState({ unit: emptyFilters, tactics: emptyFilters });
  const title = kind === "unit" ? "Unit Cards" : "Tactics Cards";
  return (
    <>
      <SectionHeading
        eyebrow="CARD ARCHIVE / GUNDAM ASSEMBLE"
        title={modern ? title : title.toUpperCase()}
      >
        {!modern && <span className="badge">LOCAL CATALOG</span>}
      </SectionHeading>
      {!modern && <p className="page-intro">
        {kind === "unit"
          ? "Explore the units. Find the starting point for your squad."
          : "Explore the tactics. Prepare your options for the next battle."}
      </p>}
      {modern && kind === "unit" && <UnitComparison cards={props.cards} />}
      <CatalogBrowser key={kind} kind={kind} {...props}
        filters={modern ? props.filters ?? filters[kind] : props.filters}
        onFiltersChange={modern ? props.onFiltersChange ?? (next => setFilters(previous => ({ ...previous, [kind]: next })))
          : props.onFiltersChange} />
    </>
  );
}

function UnitComparison({ cards }: { cards: Card[] }) {
  const units = cards.filter(card => card.kind === "unit");
  const fieldId = useId();
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const selected = [units.find(unit => unit.id === first), units.find(unit => unit.id === second)];
  return <details className="next-unit-compare">
    <summary>Compare units</summary>
    <div className="next-compare-grid">
      {([first, second] as const).map((id, index) => {
        const unit = selected[index];
        return <div key={index}>
          <label htmlFor={`${fieldId}-${index}`}>Unit {index + 1}</label>
          <select id={`${fieldId}-${index}`} value={id} onChange={event => (index === 0 ? setFirst : setSecond)(event.target.value)}>
            <option value="">Choose a unit</option>
            {units.filter(option => option.id !== selected[1 - index]?.id).map(option =>
              <option key={option.id} value={option.id}>{option.name} · {option.code}</option>)}
          </select>
          {unit && <dl>{unitStatFields.map(field => <div key={field}>
            <dt>{field}</dt><dd>{unitStatValue(unit, field) ?? "Not transcribed"}</dd>
          </div>)}</dl>}
        </div>;
      })}
    </div>
  </details>;
}
