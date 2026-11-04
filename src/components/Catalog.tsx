import { useId, useState } from "react";
import { ArrowRight, ChevronDown, Filter, Plus, Search } from "lucide-react";
import { emptyFilters, filterCards, filterOptions, MISSING_STAT, statFilterOptions, tacticsTypeOptions, unitStatFields, unitStatFilters, type CardFilters } from "../domain/catalog";
import type { Card } from "../domain/schemas";
import { Button, Dialog, EmptyState, ExternalLink, SectionHeading } from "./ui";
import { CardArtwork, CardImageDetails } from "./CardArtwork";
import { CardFaction } from "./CardFaction";
import { CardStats } from "./CardStats";
import { unitTactics } from "../domain/rules";
import { isGenericTactic, signatureTitle } from "../domain/card-affiliations";
import { useMediaQuery } from "../hooks/useMediaQuery";

function CardFlags({ card }: { card: Card }) {
  return (
    <div className="card-flags">
      {card.locallyEdited && <span className="badge badge-warning">LOCAL EDIT</span>}
      {card.source.kind === "personal" && <span className="badge">CUSTOM DATA</span>}
      {card.source.verifiedAgainstOfficial === true ? (
        <span className="badge">{card.source.kind === "official" && !card.locallyEdited ? "BANDAI SOURCE" : "VERIFIED BY EDITOR"}</span>
      ) : card.source.kind === "community-wiki" && (
        <span className="badge">WIKI · UNVERIFIED</span>
      )}
      {card.isDemo && <span className="badge badge-warning">{card.source.kind === "community-wiki" ? "DEMO (WIKI)" : "DEMO"}</span>}
      {!!card.dataWarnings?.length && !isGenericTactic(card) && (
        <span className="badge badge-warning">
          INCOMPLETE / CONFLICTING DATA
        </span>
      )}
    </div>
  );
}

export function CardDetails({
  card,
  onClose,
  onAdd,
  addIssue,
  catalog = [],
  onRelatedDetails,
  onBackToUnit,
}: {
  card: Card;
  onClose: () => void;
  onAdd?: (card: Card) => void;
  addIssue?: string;
  catalog?: Card[];
  onRelatedDetails?: (card: Card) => void;
  onBackToUnit?: () => void;
}) {
  const related = unitTactics(card, catalog);
  return (
    <Dialog title={card.name} onClose={onClose}>
      {onBackToUnit && <Button onClick={onBackToUnit}>Back to unit</Button>}
      <div className="detail-type">
        <span className="badge">
          {card.kind === "unit" ? "UNIT CARD" : "TACTICS CARD"}
        </span>
        <span className="mono">{card.code ?? "Code not transcribed"}</span>
      </div>
      <CardFlags card={card} />
      <CardImageDetails card={card} />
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
      {card.locallyEdited ? (
        <p className="source-caution">Card edited in the local panel. The stated source is a reference; this edit does not certify official data or rules.</p>
      ) : card.source.kind === "community-wiki" && (
        <p className="source-caution">
          Community wiki transcription, not yet checked against the official card. Source names, values, and typos are preserved.
        </p>
      )}
      {!!card.dataWarnings?.length && (
        <div className="validation">
          <strong>Source warnings</strong>
          <ul>
            {card.dataWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <dl className="details-grid">
        {[
          ["Series", card.series],
          ["Faction", card.faction?.trim() || "Not specified"],
          ["Set", card.set],
          ...(card.kind === "tactics" ? [["Timing", card.timing]] : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label === "Faction" ? card.kind === "unit" ? "Faction / Signature Tag / Trait" : "Faction / Signature Tag" : label}</dt>
            <dd>{label === "Faction" ? <CardFaction card={card} /> : value ?? "Not transcribed"}</dd>
          </div>
        ))}
      </dl>
      {!!Object.keys(card.metadata ?? {}).length && (
        <div className="detail-section">
          <h3>{card.source.kind === "community-wiki" && !card.locallyEdited ? "Information from the wiki" : "Card information"}</h3>
          <dl className="details-grid">
            {Object.entries(card.metadata ?? {}).filter(([key]) => key !== "Signature Tag").map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd className="whitespace-pre-wrap">
                  {value ?? "Not available"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {card.kind === "unit" && (
        <div className="detail-section">
          <h3>Stats</h3>
          {Object.keys(card.stats).length ? (
            <dl className="details-grid">
              {Object.entries(card.stats).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value ?? "Not transcribed"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Stats have not been transcribed yet.</p>
          )}
        </div>
      )}
      <div className="detail-section">
        <h3>
          {card.source.kind === "community-wiki" && !card.locallyEdited
            ? card.kind === "unit"
              ? "Wiki description"
              : "Effect reported by the wiki"
            : "Card text"}
        </h3>
        <p className="whitespace-pre-wrap">
          {card.text ?? "Text unavailable in the source."}
        </p>
        {card.kind === "tactics" && card.traits.length > 0 && (
          <div className="tags">
            {card.traits.map((trait) => (
              <span className="badge" key={trait}>
                {trait}
              </span>
            ))}
          </div>
        )}
      </div>
      {(["attack", "ability"] as const).map((category) => {
        const sections =
          card.sections?.filter((section) => section.category === category) ??
          [];
        return (
          sections.length > 0 && (
            <div className="detail-section" key={category}>
              <h3>{category === "attack" ? "Weapons and attacks" : "Abilities"}</h3>
              {sections.map((section, index) => (
                <details
                  className="card-section"
                  key={`${section.name}-${index}`}
                  open
                >
                  <summary>{section.name}</summary>
                  <p className="whitespace-pre-wrap">
                    {section.text ?? "Text unavailable."}
                  </p>
                </details>
              ))}
            </div>
          )
        );
      })}
      <div className="source-box">
        <span className="eyebrow">TRANSCRIPTION SOURCE</span>
        <ExternalLink href={card.source.url}>{card.source.title}</ExternalLink>
        <small>
          Checked on {card.source.checkedAt}. The source is recorded in the local file; HANGAR does not run online verification.
        </small>
        {card.source.attribution && <small>{card.source.attribution}</small>}
        {card.source.historyUrl && (
          <ExternalLink href={card.source.historyUrl}>
            Page authors and revision history
          </ExternalLink>
        )}
        {card.source.license && (
          <ExternalLink href={card.source.license.url}>
            {card.source.license.name}
          </ExternalLink>
        )}
      </div>
      {onAdd && (
        <Button variant="primary" disabled={Boolean(addIssue)} title={addIssue} onClick={() => onAdd(card)}>
          <Plus size={16} />
          Add to builder
        </Button>
      )}
      {onAdd && addIssue && <p className="error-text">{addIssue}</p>}
    </Dialog>
  );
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
  catalogContext?: Card[];
  filters?: CardFilters;
  onFiltersChange?: (filters: CardFilters) => void;
}) {
  const [localFilters, setLocalFilters] = useState(emptyFilters);
  const compactFilters = useMediaQuery("(max-width: 700px)");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const filters = controlledFilters ?? localFilters;
  const setFilters = onFiltersChange ?? setLocalFilters;
  const id = useId();
  const relevant = cards.filter((card) => card.kind === kind);
  const filtered = filterCards(relevant, filters, catalogContext);
  const active = Object.values(filters).some(Boolean);
  const activeFilterCount = Object.entries(filters).filter(([key, value]) => key !== "query" && Boolean(value)).length;
  return (
    <div className={compact ? "catalog-browser compact" : "catalog-browser"}>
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
            placeholder="Search name, code, or text…"
          />
        </label>
        <details className="catalog-filters" open={!compactFilters || filtersExpanded}>
          <summary onClick={(event) => {
            event.preventDefault();
            setFiltersExpanded((previous) => !previous);
          }}>
            <Filter size={17} />
            <span>Filters</span>
            {activeFilterCount > 0 && <span className="badge">{activeFilterCount} active</span>}
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <div className="catalog-filter-fields">
        <span className="filter-label">
          <Filter size={15} />
          Filter by
        </span>
        {(["series", "faction", "set"] as const).map((field) => (
          <label
            className="filter-select"
            key={field}
            htmlFor={`${id}-${field}`}
          >
            <span className="sr-only">
              {field === "series"
                ? "Series"
                : field === "faction"
                  ? kind === "unit" ? "Faction / Signature Tag / Trait" : "Faction / Signature Tag"
                  : "Set"}
            </span>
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
                    ? kind === "unit" ? "All factions / Signature Tags / Traits" : "All factions / Signature Tags"
                    : "All sets"}
              </option>
              {filterOptions(relevant, field, catalogContext).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
        {kind === "tactics" && (
          <label className="filter-select">
            <span className="sr-only">Tactics type</span>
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
          </div>
        </details>
      </div>
      <div className="catalog-count">
        <span>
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
        <span className="mono">ALPHABETICAL ORDER</span>
      </div>
      {filtered.length ? (
        <div className="card-grid">
          {filtered.map((card) => (
            <article className="catalog-card" key={card.id}>
              <button
                className="card-detail-button"
                onClick={() => onDetails(card)}
              >
                <h3>{card.name}</h3>
                <CardArtwork card={card} />
                {card.code && <span className="eyebrow card-code">{card.code}</span>}
                <p>{card.series ?? "Series not transcribed"}</p>
              </button>
              <CardFaction card={card} selectedFaction={filters.faction} onFilter={faction => setFilters({...filters,faction})}/>
              {card.kind === "unit" && <CardStats card={card} filters={filters} onFilter={(field,value) => setFilters({ ...filters, [unitStatFilters[field]]: value })} />}
              <button type="button" className="text-link card-details-link" aria-label={`Details for ${card.name}`} onClick={() => onDetails(card)}>
                Details <ArrowRight size={15}/>
              </button>
              <CardFlags card={card} />
              {getCardNote && <p className="card-rule-note">{getCardNote(card)}</p>}
              {getAddIssue?.(card) && getAddIssue(card) !== getCardNote?.(card) && <p className="card-rule-note error-text">{getAddIssue(card)}</p>}
              {onAdd && (
                <Button disabled={Boolean(getAddIssue?.(card))} title={getAddIssue?.(card)} onClick={() => onAdd(card)}>
                  <Plus size={15} />
                  Add
                </Button>
              )}
            </article>
          ))}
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
  return (
    <>
      <SectionHeading
        eyebrow="CARD ARCHIVE / GUNDAM ASSEMBLE"
        title={kind === "unit" ? "UNIT CARDS" : "TACTICS CARDS"}
      >
        <span className="badge">LOCAL CATALOG</span>
      </SectionHeading>
      <p className="page-intro">
        {kind === "unit"
          ? "Explore the units. Find the starting point for your squad."
          : "Explore the tactics. Prepare your options for the next battle."}
      </p>
      <CatalogBrowser key={kind} kind={kind} {...props} />
    </>
  );
}
