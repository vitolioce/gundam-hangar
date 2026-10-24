import { useId, useState } from "react";
import { ArrowRight, Filter, Plus, Search, Shield, Layers } from "lucide-react";
import { emptyFilters, filterCards, filterOptions } from "../domain/catalog";
import type { Card } from "../domain/schemas";
import { Button, Dialog, EmptyState, ExternalLink, SectionHeading } from "./ui";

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
      <dl className="details-grid">
        {[
          ["Serie", card.series],
          ["Fazione", card.faction],
          ["Set", card.set],
          ...(card.kind === "tactics" ? [["Timing", card.timing]] : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? "Non trascritto"}</dd>
          </div>
        ))}
      </dl>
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
        <h3>Testo della carta</h3>
        <p className="whitespace-pre-wrap">
          {card.text ?? "Testo ufficiale non ancora trascritto."}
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
      <div className="source-box">
        <span className="eyebrow">FONTE DELLA TRASCRIZIONE</span>
        <ExternalLink href={card.source.url}>{card.source.title}</ExternalLink>
        <small>
          Verificata il {card.source.checkedAt}. La fonte è registrata nel file
          locale; HANGAR non effettua verifiche online.
        </small>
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
                <div className="card-art">
                  {kind === "unit" ? (
                    <Shield size={48} strokeWidth={0.7} />
                  ) : (
                    <Layers size={48} strokeWidth={0.7} />
                  )}
                  <span>IMMAGINE NON TRASCRITTA</span>
                </div>
                <span className="eyebrow">
                  {card.code ?? "GUNDAM ASSEMBLE"}
                </span>
                <h3>{card.name}</h3>
                <p>{card.series ?? "Serie non trascritta"}</p>
                <span className="text-link">
                  Dettagli
                  <ArrowRight size={15} />
                </span>
              </button>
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
              : `Le ${kind === "unit" ? "Unit Cards" : "Tactics Cards"} verranno aggiunte da fonti ufficiali verificate. Non mostriamo carte dimostrative o statistiche inventate.`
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
