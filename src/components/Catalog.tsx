import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { cardText, cardSectionText, cardComponentText, translatedCardSearchText } from "../i18n/card-text";
import { CardOriginalText, CardTranslationBadge } from "./CardTranslation";
import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { unitComponentFor } from "../data/unit-components";
import { ArrowRight, Check, ChevronDown, Filter, Grid2X2, List, Plus, Search, X } from "lucide-react";
import { emptyFilters, filterCards, filterOptions, MISSING_STAT, statFilterOptions, tacticsTypeOptions, unitStatFields, unitStatFilters, unitStatValue, type CardFilters } from "../domain/catalog";
import type { Card } from "../domain/schemas";
import { Button, Dialog, EmptyState, ExternalLink, SectionHeading } from "./ui";
import { CardArtwork, CardImageDetails } from "./CardArtwork";
import { CardFaction } from "./CardFaction";
import TacticsEffect from "./TacticsEffect";
import { CardStats } from "./CardStats";
import { CatalogUnitWeapons } from "./CatalogUnitWeapons";
import { unitTactics, type TacticsGroup } from "../domain/rules";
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
  useLocale();
  if (!card.locallyEdited && card.source.kind !== "personal" && card.source.kind !== "community-wiki" &&
      !card.isDemo && !(provenance && card.source.verifiedAgainstOfficial) &&
      !(card.dataWarnings?.length && !isGenericTactic(card))) return null;
  return (
    <div className="card-flags">
      {card.locallyEdited && <span className="badge badge-warning">{t("catalog.local.edit")}</span>}
      {card.source.kind === "personal" && <span className="badge">{t("catalog.custom.data")}</span>}
      {provenance && card.source.verifiedAgainstOfficial === true && (
        <span className="badge">{localize(card.source.kind === "official" && !card.locallyEdited ? "BANDAI SOURCE" : "VERIFIED BY EDITOR")}</span>
      )}
      {card.source.kind === "community-wiki" && <span className="badge badge-warning">{t("catalog.wiki.unverified")}</span>}
      {card.isDemo && <span className="badge badge-warning">{localize(card.source.kind === "community-wiki" ? "DEMO (WIKI)" : "DEMO")}</span>}
      {!!card.dataWarnings?.length && !isGenericTactic(card) && (
        <span className="card-data-note">{localize(imageOnlyData(card) ? "Image-only values" : "Data notes available")}</span>
      )}
    </div>
  );
}

export function CardDetails({
  card, onClose, onAdd, addIssue, catalog = [], onRelatedDetails, onBackToUnit, focusedUnitDetails = false,
}: {
  card: Card;
  onClose: () => void;
  onAdd?: (card: Card) => void;
  addIssue?: string;
  catalog?: Card[];
  onRelatedDetails?: (card: Card) => void;
  onBackToUnit?: () => void;
  focusedUnitDetails?: boolean;
}) {
  useLocale();
  const { modern } = useWorkspacePresentation();
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!modern) return;
    const dialog = content.current?.closest("dialog");
    dialog?.scrollTo(0, 0);
    dialog?.querySelector<HTMLButtonElement>(".modal-heading button")?.focus({ preventScroll: true });
  }, [card.id, modern]);
  const focusedUnit = focusedUnitDetails && card.kind === "unit";
  const related = unitTactics(card, catalog);
  const relatedUnits = modern && card.kind === "tactics" ? catalog.filter(unit => {
    if (unit.kind !== "unit") return false;
    const { exclusive, shared } = unitTactics(unit, catalog);
    return [...exclusive, ...shared].some(tactic => tactic.id === card.id);
  }) : [];
  const displayedText = cardText(card).text;
  const effectText = card.kind === "tactics" ? tacticsEffectText(displayedText) : displayedText;
  const component = card.kind === "unit" ? unitComponentFor(card.code) : undefined;
  const type = card.kind === "tactics" ? card.metadata?.Type : undefined;
  return (
    <Dialog title={card.name} onClose={onClose}>
      <div className="card-detail-workspace" ref={content} key={card.id}>
      {onBackToUnit && <Button onClick={onBackToUnit}>{localize(modern ? "Back to previous card" : "Back to unit")}</Button>}
      <div className="detail-type">
        <span className="badge">{localize(card.kind === "unit" ? "UNIT CARD" : "TACTICS CARD")}</span>
        <span className="mono">{localize(card.code ?? "Code not transcribed")}</span>
        {type && <span className="card-type-label">{type}</span>}
      </div>
      <CardFaction card={card} />
      <CardTranslationBadge card={card} />
      {onAdd && <div className="card-detail-add">
        <Button variant="primary" disabled={Boolean(addIssue)} title={localize(addIssue)} onClick={() => onAdd(card)}>
          <Plus size={16} />{t("catalog.add.to.builder")}</Button>
        {addIssue && <p className="card-add-explanation">{localize(addIssue)}</p>}
      </div>}
      {card.kind === "unit" && (
        <section className="detail-gameplay-section" aria-label={t("catalog.unit.statistics")}>
          <h3>{t("cardeditor.stats")}</h3>
          {focusedUnit ? <dl className="details-grid detail-stat-grid detail-stat-grid--focused">
            {unitStatFields.map(field => {
              const value = unitStatValue(card, field);
              return <div key={field}>
                <dt>{field === "Timeline" ? <><span className="sr-only">{localize(field)}</span><span aria-hidden="true">TL</span></> : localize(field)}</dt>
                <dd>{value ?? <><span className="sr-only">{localize("Not transcribed")}</span><span aria-hidden="true">–</span></>}</dd>
              </div>;
            })}
          </dl> : Object.keys(card.stats).length ? <dl className="details-grid detail-stat-grid">
            {Object.entries(card.stats).map(([key, value]) => <div key={key}>
              <dt>{localize(key)}</dt><dd>{(value ?? localize("Not transcribed"))}</dd>
            </div>)}
          </dl> : <p>{t("catalog.read.the.original.image.for.this.unit.s.statistics")}</p>}
        </section>
      )}
      {(!focusedUnit || effectText) && <section className="detail-gameplay-section" aria-label={t("catalog.card.effect.and.text")}>
        <h3>{localize(card.source.kind === "community-wiki" && !card.locallyEdited
          ? card.kind === "unit" ? "Wiki description" : "Effect reported by the wiki"
          : card.kind === "tactics" ? "Card effect" : "Card text")}</h3>
        <p className="whitespace-pre-wrap">{(effectText ?? localize("Read the original card image for the complete text."))}</p>
        {card.kind === "tactics" && card.timing && <p className="detail-timing"><strong>{t("buildsummary.timing")}</strong> {card.timing}</p>}
      </section>}
      {focusedUnit && <CatalogUnitWeapons card={card} />}
      {(["attack", "ability"] as const).filter(category => !focusedUnit || category !== "attack").map(category => {
        const sections = card.sections?.filter(section => section.category === category) ?? [];
        return sections.length > 0 && <section className="detail-gameplay-section" key={category}>
          <h3>{localize(category === "attack" ? "Weapons and attacks" : "Abilities")}</h3>
          {sections.map((section, index) => <details className="card-section" key={`${section.name}-${index}`} open={!modern}>
            <summary>{section.name}</summary><p>{(cardSectionText(card, section).text ?? localize("Read the original image for these values."))}</p>
          </details>)}
        </section>;
      })}
      {component && <section className="detail-gameplay-section card-component" aria-label={t("catalog.included.component")}>
        <h3>{t("catalog.included.component")}</h3>
        <div className="card-component-layout">
          <a href={component.image} target="_blank" rel="noreferrer"
            aria-label={t("catalog.open.full.size.p0.card.in.a.new.tab", { p0: component.name })}>
            <img src={component.image} width={component.width} height={component.height}
              loading="lazy" decoding="async" alt="" />
            <span>{t("catalog.open.full.size.card")}</span>
          </a>
          <div>
            <h4>{component.name}</h4>
            <p className="card-component-meta">{localize(component.kind)} · {component.code}</p>
            <p>{cardComponentText(card, component).text}</p>
            {component.kind === "Remote Weapon System" && <p>
              {t("catalog.hp.1.vp.2.returns.to")} {card.name.split(" (")[0]}{t("catalog.s.supply.when.the.rws.or.its.unit.is")}</p>}
          </div>
        </div>
      </section>}
      <CardOriginalText card={card} />
      <section className="detail-gameplay-section card-original-section" aria-label={t("catalog.original.card.image")}>
        <h3>{t("catalog.original.card")}</h3>
        {!focusedUnit && imageOnlyData(card) && <p className="image-values-notice">{t("catalog.some.costs.and.values.are.available.only.in.this")}</p>}
        <CardImageDetails card={card} />
      </section>
      {card.kind === "unit" && <section className="unit-tactics detail-section" aria-label={t("catalog.tactics.associated.with.this.unit")}>
        <h3>{t("catalog.exclusive.signature.tactics")}</h3>
        {!focusedUnit && <p>{t("catalog.these.cards.require.this.exact.signature.title.add.this")}</p>}
        {related.exclusive.length ? <div className={focusedUnit ? "focused-signature-grid" : "unit-tactics-grid"}>{related.exclusive.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/>
          {focusedUnit ? <div className="signature-tactic-copy">
            <strong>{tactic.name}</strong><small>{tactic.code}</small>
            <p className="whitespace-pre-wrap">{tacticsEffectText(cardText(tactic).text) ?? localize("Read the original card image for the complete text.")}</p>
            {onRelatedDetails && <Button aria-label={t("catalog.view.named.card", { p0: tactic.name })} onClick={() => onRelatedDetails(tactic)}>{t("catalog.view")}</Button>}
          </div> : <>
            <strong>{tactic.name}</strong><small>{tactic.code}</small>
            {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>{t("catalog.view")} {tactic.name}</Button>}
          </>}
        </article>)}</div> : <p>{t("catalog.no.matching.signature.tactics.in.this.catalog")}</p>}
        {!focusedUnit && !!related.shared.length && <section className="shared-tactics" aria-label={t("catalog.shared.faction.and.trait.tactics")}><h3>{t("catalog.shared.faction.and.trait.tactics.2")}{related.shared.length})</h3><p>{t("catalog.these.cards.match.this.unit.s.factions.or.traits")}</p><div className="unit-tactics-grid">{related.shared.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/><strong>{tactic.name}</strong><small>{tactic.code}</small>
          <CardFaction card={tactic}/>
          {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>{t("catalog.view")} {tactic.name}</Button>}
        </article>)}</div></section>}
        {!focusedUnit && !!related.factionSignatures.length && <section className="shared-tactics" aria-label={t("catalog.other.signature.tactics.in.these.factions")}><h3>{t("catalog.other.signature.tactics.in.these.factions.2")}{related.factionSignatures.length})</h3><p>{t("catalog.these.cards.appear.under.the.same.faction.filters.but")}</p><div className="unit-tactics-grid">{related.factionSignatures.map(tactic => <article key={tactic.id}>
          <CardArtwork card={tactic}/><strong>{tactic.name}</strong><small>{tactic.code}</small>
          <CardFaction card={tactic}/>
          <p>{t("catalog.requires.signature.tag")} {localize(signatureTitle(tactic))}</p>
          {onRelatedDetails && <Button onClick={() => onRelatedDetails(tactic)}>{t("catalog.view")} {tactic.name}</Button>}
        </article>)}</div></section>}
      </section>}
      {relatedUnits.length > 0 && <section className="detail-gameplay-section next-related-units">
        <h3>{localize(signatureTitle(card) ? "Units with this Signature" : "Units with matching faction or traits")}</h3>
        {!signatureTitle(card) && <p>{t("catalog.check.the.card.effect.for.targeting.restrictions")}</p>}
        {relatedUnits.map(unit => <Button key={unit.id} onClick={() => onRelatedDetails?.(unit)} disabled={!onRelatedDetails}>
          {unit.name} · {unit.code}<ArrowRight size={15} aria-hidden="true" />
        </Button>)}
      </section>}
      {!focusedUnit && <details className="card-reference-details">
        <summary>{t("catalog.source.data.notes.card.information")}<ChevronDown size={17} aria-hidden="true" /></summary>
        <CardFlags card={card} provenance />
        {card.locallyEdited ? <p className="source-caution">{t("catalog.card.edited.in.the.local.panel.its.source.is")}</p>
          : card.source.kind === "community-wiki" && <p className="source-caution">{t("catalog.community.wiki.transcription.not.yet.checked.against.the.official")}</p>}
        {!!card.dataWarnings?.length && <div className="card-source-notes">
          <strong>{t("catalog.source.warnings")}</strong>
          <ul>{card.dataWarnings.map(note => <li key={note}>{localize(note)}</li>)}</ul>
        </div>}
        <dl className="details-grid">
          {[["Series", card.series], ["Set", card.set]].map(([label, value]) => <div key={label}>
            <dt>{localize(label)}</dt><dd>{(value ?? localize("Not transcribed"))}</dd>
          </div>)}
        </dl>
        {!!Object.keys(card.metadata ?? {}).length && <section className="detail-section">
          <h3>{localize(card.source.kind === "community-wiki" && !card.locallyEdited ? "Information from the wiki" : "Card information")}</h3>
          <dl className="details-grid">{Object.entries(card.metadata ?? {}).filter(([key]) => key !== "Signature Tag").map(([key, value]) => <div key={key}>
            <dt>{localize(key)}</dt><dd className="whitespace-pre-wrap">{(value ?? localize("Not available"))}</dd>
          </div>)}</dl>
        </section>}
        <div className="source-box">
          <span className="eyebrow">{t("catalog.transcription.source")}</span>
          <ExternalLink href={card.source.url}>{localize(card.source.title)}</ExternalLink>
          <small>{t("catalog.checked.on")} {localize(card.source.checkedAt)}{t("catalog.source.recorded.locally.hangar.does.not.run.online.verification")}</small>
          {card.source.attribution && <small>{localize(card.source.attribution)}</small>}
          {card.source.historyUrl && <ExternalLink href={card.source.historyUrl}>{t("catalog.page.authors.and.revision.history")}</ExternalLink>}
          {card.source.license && <ExternalLink href={card.source.license.url}>{card.source.license.name}</ExternalLink>}
        </div>
      </details>}
      </div>
    </Dialog>
  );
}
function setLabel(set: string) {
  return set.match(/\[([A-Z]+\d+)\]$/)?.[1] ?? set;
}

const tacticsGroupTitles = {
  signature: "builder.group.signature",
  faction: "builder.group.faction",
  generic: "builder.group.generic",
  unavailable: "builder.group.unavailable",
} as const satisfies Record<TacticsGroup, string>;
const tacticsGroupOrder = ["signature", "faction", "generic", "unavailable"] as const satisfies readonly TacticsGroup[];

function TacticsAccordion({ group, count, children }: { group: TacticsGroup; count: number; children: () => ReactNode }) {
  const [open, setOpen] = useState(group === "signature");
  return <details className="builder-tactics-group" data-tactics-group={group} open={open}
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><span>{t(tacticsGroupTitles[group])}</span><span className="tactics-group-count">{count}</span>
      <ChevronDown size={18} aria-hidden="true" /></summary>
    {open && (count ? children() : <p className="tactics-group-empty">{t("builder.group.empty")}</p>)}
  </details>;
}

export function CatalogBrowser({
  cards,
  kind,
  onDetails,
  onAdd,
  onRemove,
  onGuide,
  compact = false,
  getAddIssue,
  getCardNote,
  getSelectedQuantity,
  catalogContext = cards,
  filters: controlledFilters,
  onFiltersChange,
  tacticsGroups,
  showUnavailableGroup = false,
}: {
  cards: Card[];
  kind: Card["kind"];
  onDetails: (card: Card) => void;
  onAdd?: (card: Card) => void;
  onRemove?: (card: Card) => void;
  onGuide: () => void;
  compact?: boolean;
  getAddIssue?: (card: Card) => string | undefined;
  getCardNote?: (card: Card) => string;
  getSelectedQuantity?: (card: Card) => number;
  catalogContext?: Card[];
  filters?: CardFilters;
  onFiltersChange?: (filters: CardFilters) => void;
  tacticsGroups?: ReadonlyMap<string, TacticsGroup>;
  showUnavailableGroup?: boolean;
}) {
  useLocale();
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
  const filtered = filterCards(relevant, filters, catalogContext, translatedCardSearchText);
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
  function renderCards(items: Card[]) {
    return (
      <div className="card-grid">
        {items.map((card) => {
          const quantity = getSelectedQuantity?.(card) ?? 0;
          const issue = getAddIssue?.(card);
          const note = getCardNote?.(card);
          const isToggle = card.kind === "tactics" && Boolean(onRemove);
          const canRemove = isToggle && quantity > 0;
          return (
          <article className={`catalog-card${quantity > 0 ? " is-selected" : ""}`} key={card.id}>
            <button
              className="card-detail-button"
              onClick={() => onDetails(card)}
            >
              <div className="catalog-card-heading">
                <h3>{card.name}</h3>
                {quantity > 0 && <span className="catalog-selected"><Check size={14} aria-hidden="true" />{t("catalog.selected")}{localize(quantity > 1 ? ` · ${quantity}` : "")}</span>}
              </div>
              <CardArtwork card={card} />
              {card.code && <span className="eyebrow card-code">{card.code}</span>}
              {card.series && <p>{localize(card.series)}</p>}
            </button>
            <div className="catalog-card-content">
            <CardFaction card={card} selectedFaction={filters.faction} onFilter={faction => setFilters({...filters,faction})}/>
            {card.kind === "unit" && <CardStats card={card} filters={filters} onFilter={(field,value) => setFilters({ ...filters, [unitStatFilters[field]]: value })} />}
            {card.kind === "tactics" && <div className="tactics-card-summary">
              {card.metadata?.Type && <span className="card-type-label">{card.metadata.Type}</span>}
              <TacticsEffect card={card} />
            </div>}
            <div className="catalog-card-actions">
            <button type="button" className="text-link card-details-link" aria-label={t("buildsummary.details.for.p0", { p0: card.name })} onClick={() => onDetails(card)}>
              {t("battlecompanion.details")}<ArrowRight size={15}/>
            </button>
            {onAdd && (
              <Button className={canRemove || quantity > 0 && issue ? "catalog-selected-action" : ""}
                aria-pressed={isToggle ? quantity > 0 : undefined}
                aria-label={isToggle ? card.name : undefined}
                disabled={!canRemove && Boolean(issue)}
                title={canRemove ? t("builder.remove.p0", { p0: card.name }) : localize(issue)}
                onClick={() => canRemove ? onRemove?.(card) : onAdd(card)}>
                {canRemove || quantity > 0 && issue ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                {localize(canRemove || quantity > 0 && issue ? "Selected" : quantity > 0 ? "Add another" : "Add")}
              </Button>
            )}
            </div>
            {note && <p className="card-rule-note">{localize(note)}</p>}
            {issue && issue !== note && !(quantity > 0 && /one copy/i.test(issue)) && <p className="card-rule-note error-text">{localize(issue)}</p>}
            <CardFlags card={card} />
            </div>
          </article>
        );})}
      </div>
    );
  }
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
          <span>{t("catalog.catalog.sources")}</span>
          <p>
            {t("catalog.cards.marked.bandai.source.come.from.the.official.web")}</p>
          <button className="text-link" onClick={onGuide}>
            {t("catalog.sources.and.limitations")}<ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="catalog-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">{t("catalog.search.cards")}</span>
          <input
            value={filters.query}
            onChange={(event) =>
              setFilters({ ...filters, query: event.target.value })
            }
            placeholder={localize(modern ? "Search cards…" : "Search name, code, or text…")}
          />
        </label>
          <button type="button" className="catalog-filter-toggle" aria-expanded={filtersExpanded}
            aria-controls={`${id}-filters`} onClick={() => setFiltersExpanded(previous => !previous)}>
            <Filter size={17} />
            <span>{t("catalog.filters")}</span>
            {activeFilterCount > 0 && <span className="catalog-filter-badge">{localize(activeFilterCount)}<span className="sr-only"> {t("catalog.active")}</span></span>}
            <ChevronDown size={17} aria-hidden="true" />
          </button>
          <div id={`${id}-filters`} className="catalog-filter-fields" hidden={!filtersExpanded}>
        {(["series", "faction", "set"] as const).map((field) => (
          <label
            className="filter-select"
            key={field}
            htmlFor={`${id}-${field}`}
          >
            <span className="catalog-filter-label">{localize(filterLabels[field])}</span>
            <select
              id={`${id}-${field}`}
              value={filters[field]}
              onChange={(event) =>
                setFilters({ ...filters, [field]: event.target.value })
              }
            >
              <option value="">
                {localize(field === "series"
                  ? "All series"
                  : field === "faction"
                    ? "Any"
                    : "All sets")}
              </option>
              {filterOptions(relevant, field, catalogContext).filter(value => field !== "set" || !hiddenSets.includes(value)).map((value) => (
                <option key={value} value={value} title={localize(value)}>{localize(field === "set" ? setLabel(value) : value)}</option>
              ))}
            </select>
          </label>
        ))}
        {kind === "tactics" && (
          <label className="filter-select">
            <span className="catalog-filter-label">{t("catalog.tactics.type")}</span>
            <select
              value={filters.tacticsType ?? ""}
              onChange={(event) =>
                setFilters({ ...filters, tacticsType: event.target.value })
              }
            >
              <option value="">{t("catalog.all.types")}</option>
              {tacticsTypeOptions(relevant)
                .map((type) => (
                  <option key={type} value={type}>{localize(type)}</option>
                ))}
            </select>
          </label>
        )}
        {kind === "unit" && <div className="unit-stat-filters" role="group" aria-label={t("catalog.stat.filters")}>
          <span className="stat-filter-heading">{t("cardeditor.stats")}</span>
          {unitStatFields.map(field => <label className="filter-select stat-filter-select" key={field}>
            <span>{localize(field)}</span>
            <select value={filters[unitStatFilters[field]]} onChange={event => setFilters({ ...filters, [unitStatFilters[field]]: event.target.value })}>
              <option value="">{t("catalog.any")}</option>
              {statFilterOptions(relevant,field).map(value => <option value={value} key={value} title={localize(value === MISSING_STAT ? "Not available" : value)}>{localize(value === MISSING_STAT ? "N/A" : value)}</option>)}
            </select>
          </label>)}
        </div>}
        {setOptions.length > 0 && <fieldset className="catalog-hidden-sets">
          <legend>{t("catalog.hide.sets")}</legend>
          {setOptions.map(set => <label key={set} title={localize(set)}>
            <input type="checkbox" aria-label={t("catalog.hide.p0", { p0: set })} checked={hiddenSets.includes(set)} onChange={event => {
              const next = event.target.checked ? [...hiddenSets, set] : hiddenSets.filter(value => value !== set);
              setFilters({ ...filters, hiddenSets: next, set: next.includes(filters.set) ? "" : filters.set });
            }} />
            {localize(setLabel(set))}
          </label>)}
        </fieldset>}
          </div>
        {!filtersExpanded && hiddenSets.length > 0 && <div className="catalog-hidden-summary" role="group" aria-label={t("catalog.hidden.sets")}>
          <span>{t("catalog.hidden.sets")}</span>
          {hiddenSets.map(set => <button type="button" key={set} aria-label={t("catalog.show.p0", { p0: set })}
            title={t("catalog.show.p0", { p0: set })} onClick={() => setFilters({ ...filters, hiddenSets: hiddenSets.filter(value => value !== set) })}>
            {localize(setLabel(set))} <X size={14} aria-hidden="true" />
          </button>)}
        </div>}
      </div>
      {modern && removableFilters.some(filter => filter.label) && <div className="next-active-filters" role="group" aria-label={t("catalog.active.filters")}>
        {removableFilters.map(({ key, label }) => label && <button type="button" key={key}
          aria-label={t("catalog.remove.filter.p0", { p0: label })} onClick={() => setFilters({ ...filters, [key]: "" })}>
          {localize(label)}<X size={14} aria-hidden="true" />
        </button>)}
      </div>}
      <div className="catalog-count">
        <span aria-live={modern ? "polite" : undefined}>
          {filtered.length} {localize(kind === "unit" ? "Unit Cards" : "Tactics Cards")}
        </span>
        {active && (
          <button
            className="text-link"
            onClick={() => setFilters(emptyFilters)}
          >
            {t("catalog.clear.filters")}</button>
        )}
        <div className="catalog-layout-switch" role="group" aria-label={t("catalog.card.layout")}>
          <button type="button" aria-label={localize(modern ? "Cards grid view" : "Card grid view")} aria-pressed={layout === "cards"} onClick={() => setChosenLayout("cards")}>
            <Grid2X2 size={16} /><span>{t("catalog.cards")}</span>
          </button>
          <button type="button" aria-label={t("catalog.compact.list.view")} aria-pressed={layout === "list"} onClick={() => setChosenLayout("list")}>
            <List size={17} /><span>{t("catalog.compact")}</span>
          </button>
        </div>
      </div>
      {tacticsGroups ? <div className="builder-tactics-groups">
        {tacticsGroupOrder.filter(group => showUnavailableGroup || group !== "unavailable").map(group => {
          const items = filtered.filter(card => tacticsGroups.get(card.id) === group);
          return <TacticsAccordion key={group} group={group} count={items.length}>{() => renderCards(items)}</TacticsAccordion>;
        })}
      </div> : filtered.length ? renderCards(filtered)
      : (
        <EmptyState
          title={
            localize(relevant.length
              ? "No matching cards"
              : "The catalog is being prepared")
          }
          description={
            localize(relevant.length
              ? "Try a different term or change the filters to find a card."
              : t("catalog.there.are.no.p0.in.this.local.catalog.yet", { p0: kind === "unit" ? "Unit Cards" : "Tactics Cards" }))
          }
        >
          {active && (
            <Button onClick={() => setFilters(emptyFilters)}>
              {t("catalog.clear.filters")}</Button>
          )}
          <Button onClick={onGuide}>
            {t("catalog.data.and.sources")}<ArrowRight size={15} />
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
  useLocale();
  const { modern } = useWorkspacePresentation();
  const [filters, setFilters] = useState({ unit: emptyFilters, tactics: emptyFilters });
  const title = kind === "unit" ? "Unit Cards" : "Tactics Cards";
  return (
    <>
      <SectionHeading
        eyebrow={t("catalog.card.archive.gundam.assemble")}
        title={localize(modern ? title : title.toUpperCase())}
      >
        {!modern && <span className="badge">{t("catalog.local.catalog")}</span>}
      </SectionHeading>
      {!modern && <p className="page-intro">
        {localize(kind === "unit"
          ? "Explore the units. Find the starting point for your squad."
          : "Explore the tactics. Prepare your options for the next battle.")}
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
  useLocale();
  const units = cards.filter(card => card.kind === "unit");
  const fieldId = useId();
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const selected = [units.find(unit => unit.id === first), units.find(unit => unit.id === second)];
  return <details className="next-unit-compare">
    <summary>{t("catalog.compare.units")}</summary>
    <div className="next-compare-grid">
      {([first, second] as const).map((id, index) => {
        const unit = selected[index];
        return <div key={index}>
          <label htmlFor={`${fieldId}-${index}`}>{t("catalog.unit")} {localize(index + 1)}</label>
          <select id={`${fieldId}-${index}`} value={id} onChange={event => (index === 0 ? setFirst : setSecond)(event.target.value)}>
            <option value="">{t("catalog.choose.a.unit")}</option>
            {units.filter(option => option.id !== selected[1 - index]?.id).map(option =>
              <option key={option.id} value={option.id}>{option.name} · {option.code}</option>)}
          </select>
          {unit && <dl>{unitStatFields.map(field => <div key={field}>
            <dt>{localize(field)}</dt><dd>{localize(unitStatValue(unit, field) ?? "Not transcribed")}</dd>
          </div>)}</dl>}
        </div>;
      })}
    </div>
  </details>;
}
