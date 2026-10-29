import { useId, useState } from "react";
import { ArrowRight, Filter, Plus, Search } from "lucide-react";
import { emptyFilters, filterCards, filterOptions, MISSING_STAT, statFilterOptions, tacticsTypeOptions, unitStatFields, unitStatFilters } from "../domain/catalog";
import type { Card } from "../domain/schemas";
import { Button, Dialog, EmptyState, ExternalLink, SectionHeading } from "./ui";
import { CardArtwork, CardImageDetails } from "./CardArtwork";
import { CardFaction } from "./CardFaction";
import { CardStats } from "./CardStats";

function CardFlags({ card }: { card: Card }) {
  return (
    <div className="card-flags">
      {card.locallyEdited && <span className="badge badge-warning">MODIFICA LOCALE</span>}
      {card.source.kind === "personal" && <span className="badge">DATI PERSONALI</span>}
      {card.source.verifiedAgainstOfficial === true ? (
        <span className="badge">{card.source.kind === "official" && !card.locallyEdited ? "FONTE BANDAI" : "VERIFICATA DALL’EDITOR"}</span>
      ) : card.source.kind === "community-wiki" && (
        <span className="badge">WIKI · DA VERIFICARE</span>
      )}
      {card.isDemo && <span className="badge badge-warning">{card.source.kind === "community-wiki" ? "DEMO (WIKI)" : "DEMO"}</span>}
      {!!card.dataWarnings?.length && (
        <span className="badge badge-warning">
          DATI INCOMPLETI / DISCORDANTI
        </span>
      )}
    </div>
  );
}

export function CardDetails({
  card,
  onClose,
  onAdd,
}: {
  card: Card;
  onClose: () => void;
  onAdd?: (card: Card) => void;
}) {
  return (
    <Dialog title={card.name} onClose={onClose}>
      <div className="detail-type">
        <span className="badge">
          {card.kind === "unit" ? "UNIT CARD" : "TACTICS CARD"}
        </span>
        <span className="mono">{card.code ?? "Codice non trascritto"}</span>
      </div>
      <CardFlags card={card} />
      <CardImageDetails card={card} />
      {card.locallyEdited ? (
        <p className="source-caution">Scheda modificata nel pannello locale. La fonte indicata serve come riferimento; la modifica non certifica dati o regole ufficiali.</p>
      ) : card.source.kind === "community-wiki" && (
        <p className="source-caution">
          Trascrizione della wiki della community, non ancora confrontata con la
          carta ufficiale. Nomi, valori e refusi della fonte sono conservati.
        </p>
      )}
      {!!card.dataWarnings?.length && (
        <div className="validation">
          <strong>Avvisi sulla fonte</strong>
          <ul>
            {card.dataWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}
      <dl className="details-grid">
        {[
          ["Serie", card.series],
          ["Fazione", card.faction?.trim() || "Non indicata"],
          ["Set", card.set],
          ...(card.kind === "tactics" ? [["Timing", card.timing]] : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{label === "Fazione" ? <CardFaction card={card} /> : value ?? "Non trascritto"}</dd>
          </div>
        ))}
      </dl>
      {!!Object.keys(card.metadata ?? {}).length && (
        <div className="detail-section">
          <h3>{card.source.kind === "community-wiki" && !card.locallyEdited ? "Informazioni riportate nella wiki" : "Informazioni della scheda"}</h3>
          <dl className="details-grid">
            {Object.entries(card.metadata ?? {}).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd className="whitespace-pre-wrap">
                  {value ?? "Non disponibile"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {card.kind === "unit" && (
        <div className="detail-section">
          <h3>Statistiche</h3>
          {Object.keys(card.stats).length ? (
            <dl className="details-grid">
              {Object.entries(card.stats).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value ?? "Non trascritto"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Statistiche non ancora trascritte.</p>
          )}
        </div>
      )}
      <div className="detail-section">
        <h3>
          {card.source.kind === "community-wiki" && !card.locallyEdited
            ? card.kind === "unit"
              ? "Descrizione nella wiki"
              : "Effetto riportato nella wiki"
            : "Testo della carta"}
        </h3>
        <p className="whitespace-pre-wrap">
          {card.text ?? "Testo non disponibile nella fonte."}
        </p>
        {card.traits.length > 0 && (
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
              <h3>{category === "attack" ? "Armi e attacchi" : "Abilità"}</h3>
              {sections.map((section, index) => (
                <details
                  className="card-section"
                  key={`${section.name}-${index}`}
                  open
                >
                  <summary>{section.name}</summary>
                  <p className="whitespace-pre-wrap">
                    {section.text ?? "Testo non disponibile."}
                  </p>
                </details>
              ))}
            </div>
          )
        );
      })}
      <div className="source-box">
        <span className="eyebrow">FONTE DELLA TRASCRIZIONE</span>
        <ExternalLink href={card.source.url}>{card.source.title}</ExternalLink>
        <small>
          Consultata il {card.source.checkedAt}. La fonte è registrata nel file
          locale; HANGAR non effettua verifiche online.
        </small>
        {card.source.attribution && <small>{card.source.attribution}</small>}
        {card.source.historyUrl && (
          <ExternalLink href={card.source.historyUrl}>
            Autori e cronologia della pagina
          </ExternalLink>
        )}
        {card.source.license && (
          <ExternalLink href={card.source.license.url}>
            {card.source.license.name}
          </ExternalLink>
        )}
      </div>
      {onAdd && (
        <Button variant="primary" onClick={() => onAdd(card)}>
          <Plus size={16} />
          Aggiungi al builder
        </Button>
      )}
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
}: {
  cards: Card[];
  kind: Card["kind"];
  onDetails: (card: Card) => void;
  onAdd?: (card: Card) => void;
  onGuide: () => void;
  compact?: boolean;
}) {
  const [filters, setFilters] = useState(emptyFilters);
  const id = useId();
  const relevant = cards.filter((card) => card.kind === kind);
  const filtered = filterCards(relevant, filters);
  const active = Object.values(filters).some(Boolean);
  return (
    <div className={compact ? "catalog-browser compact" : "catalog-browser"}>
      {relevant.some((card) => card.source.kind === "community-wiki") && (
        <div className="catalog-source-notice">
          <span>FONTI DEL CATALOGO</span>
          <p>
            Le schede con badge «FONTE BANDAI» provengono dai dettagli web ufficiali.
            Le altre trascrizioni della wiki restano da verificare. Demo e dati
            mancanti sono segnalati nei dettagli.
          </p>
          <button className="text-link" onClick={onGuide}>
            Fonti e limiti
            <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="catalog-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">Cerca carte</span>
          <input
            value={filters.query}
            onChange={(event) =>
              setFilters({ ...filters, query: event.target.value })
            }
            placeholder="Cerca per nome, codice o testo…"
          />
        </label>
        <span className="filter-label">
          <Filter size={15} />
          Filtra per
        </span>
        {(["series", "faction", "set"] as const).map((field) => (
          <label
            className="filter-select"
            key={field}
            htmlFor={`${id}-${field}`}
          >
            <span className="sr-only">
              {field === "series"
                ? "Serie"
                : field === "faction"
                  ? "Fazione"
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
                  ? "Tutte le serie"
                  : field === "faction"
                    ? "Tutte le fazioni"
                    : "Tutti i set"}
              </option>
              {filterOptions(relevant, field).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
        {kind === "tactics" && (
          <label className="filter-select">
            <span className="sr-only">Tipo di tattica</span>
            <select
              value={filters.tacticsType ?? ""}
              onChange={(event) =>
                setFilters({ ...filters, tacticsType: event.target.value })
              }
            >
              <option value="">Tutti i tipi</option>
              {tacticsTypeOptions(relevant)
                .map((type) => (
                  <option key={type}>{type}</option>
                ))}
            </select>
          </label>
        )}
        {kind === "unit" && <div className="unit-stat-filters" role="group" aria-label="Filtri statistiche">
          <span className="stat-filter-heading">Statistiche</span>
          {unitStatFields.map(field => <label className="filter-select stat-filter-select" key={field}>
            <span>{field}</span>
            <select value={filters[unitStatFilters[field]]} onChange={event => setFilters(current => ({ ...current, [unitStatFilters[field]]: event.target.value }))}>
              <option value="">Qualsiasi</option>
              {statFilterOptions(relevant,field).map(value => <option value={value} key={value} title={value === MISSING_STAT ? "Non disponibile" : value}>{value === MISSING_STAT ? "Non disp." : value}</option>)}
            </select>
          </label>)}
        </div>}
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
            Azzera filtri
          </button>
        )}
        <span className="mono">ORDINE ALFABETICO</span>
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
                <CardFaction card={card} />
                {card.code && <span className="eyebrow card-code">{card.code}</span>}
                <p>{card.series ?? "Serie non trascritta"}</p>
              </button>
              {card.kind === "unit" && <CardStats card={card} filters={filters} onFilter={(field,value) => setFilters(current => ({ ...current, [unitStatFilters[field]]: value }))} />}
              <button type="button" className="text-link card-details-link" aria-label={`Dettagli di ${card.name}`} onClick={() => onDetails(card)}>
                Dettagli <ArrowRight size={15}/>
              </button>
              <CardFlags card={card} />
              {onAdd && (
                <Button onClick={() => onAdd(card)}>
                  <Plus size={15} />
                  Aggiungi
                </Button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title={
            relevant.length
              ? "Nessuna carta corrispondente"
              : "Il catalogo è in preparazione"
          }
          description={
            relevant.length
              ? "Prova un altro termine o modifica i filtri per trovare la carta."
              : `Non sono ancora presenti ${kind === "unit" ? "Unit Cards" : "Tactics Cards"} in questo catalogo locale.`
          }
        >
          {active && (
            <Button onClick={() => setFilters(emptyFilters)}>
              Azzera filtri
            </Button>
          )}
          <Button onClick={onGuide}>
            Dati e fonti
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
        eyebrow="ARCHIVIO CARTE / GUNDAM ASSEMBLE"
        title={kind === "unit" ? "UNIT CARDS" : "TACTICS CARDS"}
      >
        <span className="badge">CATALOGO LOCALE</span>
      </SectionHeading>
      <p className="page-intro">
        {kind === "unit"
          ? "Conosci le unità. Trova il punto di partenza per la tua squadra."
          : "Esplora le tattiche. Prepara le opzioni per la tua prossima battaglia."}
      </p>
      <CatalogBrowser key={kind} kind={kind} {...props} />
    </>
  );
}
