import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { cardText } from "../i18n/card-text";
import { CardTranslationBadge } from "./CardTranslation";
import { tacticsEffectText } from "./tactics-effect-text";
import { ArrowLeft, ArrowRight, Blocks, Command, Pencil } from "lucide-react";
import type { Build, Card } from "../domain/schemas";
import { gamePhases, linkedSquad } from "../domain/rules";
import { unitStatFields, unitStatValue } from "../domain/catalog";
import { squadExportData } from "../domain/squad-export";
import { CardArtwork } from "./CardArtwork";
import { CardFaction } from "./CardFaction";
import { BuildProgress } from "./BuildPreview";
import TacticsDraw from "./TacticsDraw";
import SquadExport from "./SquadExport";
import { Button, EmptyState, SectionHeading } from "./ui";
import "../styles/build-summary.css";

// Opening a deck must retain that exact deck, including when its squad is missing.
// Opening a squad starts with its most recently edited linked deck.
export function summaryComposition(build: Build, builds: Build[]) {
  const squad = build.kind === "squad" ? build : linkedSquad(build, builds);
  const decks = squad ? builds.filter(item => item.kind === "deck" && item.squadId === squad.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
  const deck = build.kind === "deck" ? build : decks[0];
  return { squad, deck, decks };
}

function SummaryCards({ build, cards, onDetails }: {
  build: Build; cards: Card[]; onDetails: (card: Card) => void;
}) {
  useLocale();
  if (!build.entries.length) return <p className="summary-empty">
    {localize(build.kind === "squad" ? "No units selected yet. Edit this squad to add units." : "No tactics selected yet. Edit this deck to add cards.")}
  </p>;
  return <div className={`summary-card-grid summary-${build.kind}-grid`}>
    {build.entries.map(entry => {
      const card = cards.find(item => item.id === entry.cardId);
      return <article className="summary-card" key={entry.cardId}>
        <div className="summary-card-label"><span>{localize(card?.code ?? "Unavailable card")}</span><span className="summary-quantity" aria-label={`${entry.quantity} ${entry.quantity === 1 ? "copy" : "copies"}`}>×{entry.quantity}</span></div>
        {card ? <>
          <button type="button" className="summary-card-open" aria-label={t("buildsummary.view.p0", { p0: card.name })} onClick={() => onDetails(card)}>
            <CardArtwork card={card} />
            <h3>{card.name}</h3>
          </button>
          <CardFaction card={card} />
          {card.kind === "unit" ? <dl className="summary-unit-stats" aria-label={t("buildsummary.stats.for.p0", { p0: card.name })}>
            {unitStatFields.map(field => <div key={field}><dt>{localize(field)}</dt><dd>{localize(unitStatValue(card, field) ?? "—")}</dd></div>)}
          </dl> : <div className="summary-tactic-effect">
            {card.metadata?.Type && <span className="card-type-label">{card.metadata.Type}</span>}
            <CardTranslationBadge card={card} />
            <p>{(tacticsEffectText(cardText(card).text) ?? localize("Open the original card for its complete effect."))}</p>
            {card.timing && <p><strong>{t("buildsummary.timing")}</strong> {card.timing}</p>}
          </div>}
          <button type="button" className="text-link summary-card-details" aria-label={t("buildsummary.details.for.p0", { p0: card.name })} onClick={() => onDetails(card)}>{t("buildsummary.card.details")}<ArrowRight size={15} /></button>
        </> : <div className="summary-missing-card"><h3>{t("builder.card.unavailable")}</h3><p>{localize(entry.cardId)}</p><p>{t("buildsummary.this.saved.selection.is.preserved.edit.the.build.to")}</p></div>}
      </article>;
    })}
  </div>;
}

function BuildNotes({ build }: { build: Build }) {
  useLocale();
  return build.notes.trim() ? <details className="summary-notes"><summary>{localize(build.kind === "squad" ? "Squad notes" : "Deck notes")}</summary><p>{build.notes}</p></details> : null;
}

export default function BuildSummary({ build, builds, cards, draft, onEdit, onOpen, onBack, onDetails }: {
  build?: Build;
  builds: Build[];
  cards: Card[];
  draft?: boolean;
  onEdit: (build: Build) => void;
  onOpen: (build: Build) => void;
  onBack: () => void;
  onDetails: (card: Card) => void;
}) {
  useLocale();
  if (!build) return <EmptyState title={t("buildsummary.build.not.found")} description={t("buildsummary.this.build.is.no.longer.in.this.browser.s")}>
    <Button onClick={onBack}><ArrowLeft size={16} />{t("buildsummary.my.archive")}</Button>
  </EmptyState>;
  const { squad, deck, decks } = summaryComposition(build, builds);
  return <div className="build-summary">
    <Button variant="ghost" className="summary-back" onClick={onBack}><ArrowLeft size={16} />{t("buildsummary.my.archive")}</Button>
    <SectionHeading eyebrow={t("buildsummary.my.archive.composition.summary")} title={squad?.name ?? build.name}>
      <div className="summary-edit-actions">
        {squad && <Button onClick={() => onEdit(squad)}><Pencil size={16} />{t("builder.edit.squad")}</Button>}
        {deck && <Button onClick={() => onEdit(deck)}><Pencil size={16} />{t("buildsummary.edit.deck")}</Button>}
        {squad && <SquadExport key={JSON.stringify([squad.id, deck?.id])} data={squadExportData(squad, deck, cards)} />}
      </div>
    </SectionHeading>
    <p className="page-intro">{localize(draft ? "Builder preview. Exports include your current selection and name." :
      "Your saved units and tactics, ready to consult. Open a card to read its details and original image.")}</p>
    <div className="summary-overview">
      <div><span className="eyebrow">{t("buildsummary.squad")}</span>{squad ? <BuildProgress build={squad} cards={cards} builds={builds} /> : <p>{t("buildpreview.squad.link.required")}</p>}</div>
      <div><span className="eyebrow">{t("buildsummary.tactics.deck")}</span>{deck ? <BuildProgress build={deck} cards={cards} builds={builds} /> : <p>{t("buildsummary.no.linked.deck")}</p>}</div>
      {squad && <div><span className="eyebrow">{t("buildsummary.game.format")}</span><p>{localize(gamePhases(squad))} {t("builder.phases")}</p></div>}
    </div>
    <section className="summary-section" aria-labelledby="summary-units-heading">
      <div className="summary-section-heading"><h2 id="summary-units-heading"><Blocks size={21} />{t("buildsummary.units")}</h2>
        {squad && <span>{squad.name}</span>}
      </div>
      {squad ? <><SummaryCards build={squad} cards={cards} onDetails={onDetails} /><BuildNotes build={squad} /></> : <div className="summary-empty">
        <p>{t("buildsummary.this.deck.s.linked.squad.is.unavailable.its.saved")}</p>
        <Button onClick={() => onEdit(build)}><Pencil size={16} />{t("buildsummary.choose.squad")}</Button>
      </div>}
    </section>
    <section className="summary-section" aria-labelledby="summary-tactics-heading">
      <div className="summary-section-heading"><h2 id="summary-tactics-heading"><Command size={21} />{t("buildsummary.tactics.deck")}</h2>
        {decks.length > 1 ? <label className="summary-deck-selector"><span>{t("buildsummary.view.deck")}</span><select aria-label={t("buildsummary.view.tactics.deck")} value={deck?.id} onChange={event => {
          const next = decks.find(item => item.id === event.target.value);
          if (next) onOpen(next);
        }}>{decks.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label> : deck && <span>{deck.name}</span>}
      </div>
      {deck ? <>
        <TacticsDraw key={deck.id} deck={deck} cards={cards} phases={gamePhases(squad)} onDetails={onDetails} />
        <SummaryCards build={deck} cards={cards} onDetails={onDetails} />
        <BuildNotes build={deck} />
      </> : <div className="summary-empty">
        <p>{t("buildsummary.no.tactics.deck.is.linked.to.this.squad.yet")}</p>
        {squad && <Button onClick={() => onEdit(squad)}><Pencil size={16} />{t("buildsummary.edit.squad.to.build.a.deck")}</Button>}
      </div>}
    </section>
  </div>;
}
