import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { cardText } from "../i18n/card-text";
import { CardTranslationBadge } from "./CardTranslation";
import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useMemo, useState } from "react";
import { totalCards } from "../domain/builds";
import { verifiedSynergyCatalog } from "../domain/intelligence/synergies";
import { analyzeTacticsDeck, proposeDeckChanges, type DeckAnalysis, type DeckProposal, type TacticsRow } from "../domain/intelligence/tactics-architect";
import type { Build, Card } from "../domain/schemas";
import { CardArtwork } from "./CardArtwork";
import { Button, SectionHeading } from "./ui";
import "../styles/tactics-architect.css";

type CardDetails = (card: Card) => void;
const areas = ["Deck Overview", "Deck Improvements", "Tactics Explorer"] as const;

export default function TacticsArchitect({ cards, builds, preferredSquadId, preferredDeckId, onDetails, onOpenProposal }: {
  cards: Card[]; builds: Build[]; preferredSquadId?: string; preferredDeckId?: string;
  onDetails: CardDetails; onOpenProposal: (deck: Build) => boolean;
}) {
  useLocale();
  const [squadId, setSquadId] = useState<string>();
  const [deckId, setDeckId] = useState<string>();
  const [loaded, setLoaded] = useState<{ catalog: Card[]; verified?: Card[] }>();
  useEffect(() => {
    let current = true;
    verifiedSynergyCatalog(cards).then(
      verified => { if (current) setLoaded({ catalog: cards, verified }); },
      () => { if (current) setLoaded({ catalog: cards }); },
    );
    return () => { current = false; };
  }, [cards]);
  const sources = loaded?.catalog === cards ? loaded : undefined;
  const squads = builds.filter(build => build.kind === "squad");
  const squad = squads.find(build => build.id === (squadId ?? preferredSquadId)) ?? squads[0];
  const decks = squad ? builds.filter(build => build.kind === "deck" && build.squadId === squad.id) : [];
  const deck = decks.find(build => build.id === (deckId ?? preferredDeckId)) ?? decks[0];

  return <section className="architect">
    <SectionHeading eyebrow={t("tacticsarchitect.core.rulebook.v1.2")} title={t("sidebar.tactics.architect")} />
    <p className="page-intro">{t("tacticsarchitect.review.your.deck.s.composition.and.interactions.compare.suggested")}</p>
    <div className="architect-panel architect-filters">
      <label>{t("builder.squad")}<select aria-label={t("builder.squad")} value={squad?.id ?? ""} onChange={event => {
        setSquadId(event.target.value); setDeckId(undefined);
      }}>
        {!squads.length && <option value="">{t("synergyanalyzer.no.saved.squads")}</option>}
        {squads.map(build => <option key={build.id} value={build.id}>{build.name}</option>)}
      </select></label>
      <label>{t("builder.tactics.deck")}<select aria-label={t("builder.tactics.deck")} value={deck?.id ?? ""} onChange={event => setDeckId(event.target.value)}>
        {!decks.length && <option value="">{t("tacticsarchitect.no.linked.decks")}</option>}
        {decks.map(build => <option key={build.id} value={build.id}>{build.name}</option>)}
      </select></label>
    </div>
    {!deck || !squad
      ? <p className="architect-note">{t("tacticsarchitect.create.a.squad.and.linked.deck.in.the.builder")}</p>
      : !sources ? <p role="status">{t("synergyanalyzer.checking.card.revisions")}</p>
      : <DeckWorkspace key={JSON.stringify([squad.id, squad.entries, squad.phases, deck.id, deck.entries])}
          squad={squad} deck={deck} cards={cards} verified={sources.verified ?? []}
          onDetails={onDetails} onOpenProposal={onOpenProposal} verificationAvailable={Boolean(sources.verified)} />}
  </section>;
}

function DeckWorkspace({ squad, deck, cards, verified, onDetails, onOpenProposal, verificationAvailable }: {
  squad: Build; deck: Build; cards: Card[]; verified: Card[]; onDetails: CardDetails;
  onOpenProposal: (deck: Build) => boolean; verificationAvailable: boolean;
}) {
  const [area, setArea] = useState<(typeof areas)[number]>("Deck Overview");
  const locale = useLocale();
  const analysis = useMemo(() => analyzeTacticsDeck(squad, deck, cards, verified), [squad, deck, cards, verified, locale]);
  return <>
    <nav className="architect-tabs" aria-label={t("tacticsarchitect.tactics.architect.areas")}>
      {areas.map(item => <Button key={item} aria-pressed={item === area}
        variant={item === area ? "primary" : "secondary"} onClick={() => setArea(item)}>{localize(item)}</Button>)}
    </nav>
    {!verificationAvailable && <p role="status" className="architect-note">{t("tacticsarchitect.card.revision.verification.requires.https.or.localhost.card.composition")}</p>}
    {area === "Deck Overview" && <DeckOverview analysis={analysis} />}
    {area === "Deck Improvements" && <Improvements analysis={analysis} squad={squad} deck={deck} cards={cards}
      onOpenProposal={onOpenProposal} onDetails={onDetails} />}
    {area === "Tactics Explorer" && <TacticsExplorer rows={analysis.cards} onDetails={onDetails} />}
  </>;
}

function printedCosts(rows: TacticsRow[], resource: "timeline" | "energy") {
  const counts = new Map<number, number>();
  let unknown = 0;
  let absent = 0;
  for (const row of rows) {
    const cost = row[resource];
    if (typeof cost === "number") counts.set(cost, (counts.get(cost) ?? 0) + row.quantity);
    else if (cost === "absent" || cost === "not-applicable") absent += row.quantity;
    else unknown += row.quantity;
  }
  return [...[...counts].sort(([a], [b]) => a - b).map(([cost, copies]) => `${cost} × ${copies}`),
    ...(absent ? [t("tacticsarchitect.p0.with.no.printed.cost", { p0: absent })] : []), ...(unknown ? [t("tacticsarchitect.p0.unverified", { p0: unknown })] : [])].join(" · ") || "—";
}

function DeckOverview({ analysis }: { analysis: DeckAnalysis }) {
  useLocale();
  const categories = ["Attack", "Command", "Response", "Unknown"] as const;
  const noMatch = analysis.selected.filter(row => !row.synergies.length);
  const covered = analysis.selected.filter(row => row.synergies.length);
  const interactionCount = covered.reduce((total, row) => total + row.synergies.length, 0);
  const issues = analysis.issues.filter(issue => issue.code !== "gameplay-data");
  return <section className="architect-panel architect-overview" aria-label={t("tacticsarchitect.deck.overview")}>
    <section>
      <h2>{t("tacticsarchitect.card.composition")}</h2>
      <dl className="architect-stats">
        {categories.map(category => {
          const count = analysis.selected.filter(row => row.category === category)
            .reduce((sum, row) => sum + row.quantity, category === "Unknown" ? analysis.unresolved : 0);
          return category !== "Unknown" || count > 0
            ? <div key={category}><dt>{localize(category)}</dt><dd>{localize(count)}</dd></div>
            : null;
        })}
      </dl>
      {issues.length > 0 && <ul className="architect-note">{issues.map((issue, index) => <li key={index}>{localizeNotice(issue.message)}</li>)}</ul>}
    </section>
    <section>
      <h3>{t("tacticsarchitect.documented.interactions.in.this.deck")}{localize(interactionCount)})</h3>
      {covered.length ? <ul className="architect-interactions">{covered.map(row => <li key={row.card.id}>
        <strong>{row.card.name}</strong>
        {row.synergies.map(({ relationship }) => <p className="architect-note" key={relationship.id}>
          {localize(relationship.mechanism)}
        </p>)}
      </li>)}</ul> : <p className="architect-note">{t("tacticsarchitect.no.documented.interactions.for.the.current.deck.and.squad")}</p>}
    </section>
    {noMatch.length > 0 && <section>
      <h3>{t("tacticsarchitect.cards.without.a.documented.interaction")}{noMatch.length})</h3>
      <p className="architect-note">{t("tacticsarchitect.these.cards.may.still.be.useful.for.the.scenario")}</p>
      <ul className="architect-card-names">{noMatch.map(row => <li key={row.card.id}>{row.card.name}</li>)}</ul>
    </section>}
  </section>;
}

function TacticsExplorer({ rows, onDetails }: { rows: TacticsRow[]; onDetails: CardDetails }) {
  useLocale();
  const [category, setCategory] = useState("");
  const [eligibility, setEligibility] = useState("eligible");
  const [synergy, setSynergy] = useState("");
  const visible = rows.filter(row => (!category || row.category === category) &&
    (!eligibility || row.eligibility.allowed === (eligibility === "eligible")) &&
    (!synergy || Boolean(row.synergies.length) === (synergy === "documented")));
  return <section className="architect-panel">
    <h2>{t("tacticsarchitect.tactics.explorer")}</h2>
    <div className="architect-filters">
      <label>{t("tacticsarchitect.type")}<select aria-label={t("tacticsarchitect.type")} value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">{t("catalog.all.types")}</option>{["Attack", "Command", "Response", "Unknown"].map(item => <option key={item} value={item}>{localize(item)}</option>)}
      </select></label>
      <label>{t("tacticsarchitect.eligibility")}<select aria-label={t("tacticsarchitect.eligibility")} value={eligibility} onChange={event => setEligibility(event.target.value)}>
        <option value="eligible">{t("tacticsarchitect.eligible")}</option><option value="ineligible">{t("tacticsarchitect.ineligible")}</option><option value="">{t("tacticsarchitect.all.cards")}</option>
      </select></label>
      <label>{t("tacticsarchitect.interactions")}<select aria-label={t("tacticsarchitect.interactions")} value={synergy} onChange={event => setSynergy(event.target.value)}>
        <option value="">{t("tacticsarchitect.all.cards")}</option><option value="documented">{t("tacticsarchitect.documented")}</option><option value="none">{t("tacticsarchitect.no.annotation")}</option>
      </select></label>
    </div>
    <p className="architect-note" role="status">{visible.length} {t("matchsetupreview.cards")}</p>
    <div className="architect-explorer">{visible.map(row => <article key={row.card.id}>
      <div className="architect-art"><CardArtwork card={row.card} /></div>
      <div>
        <h3>{row.card.name}</h3>
        <p className="architect-note">{localize(row.category)} · {localize(row.quantity ? t("tacticsarchitect.in.deck.p0", { p0: row.quantity }) : "Outside deck")}{localize(row.signature && ` · Signature: ${row.signature}`)}</p>
        <p className="architect-note">{localize(row.eligibility.allowed ? "Eligible." : "Ineligible.")} {localize(row.eligibility.reason)}</p>
        <details><summary>{t("tacticsarchitect.costs.effects.and.interactions")}</summary>
          <p>{t("tacticsarchitect.timeline")} {localize(printedCosts([{ ...row, quantity: 1 }], "timeline"))} {t("tacticsarchitect.energy")} {localize(printedCosts([{ ...row, quantity: 1 }], "energy"))}</p>
          <CardTranslationBadge card={row.card} />
          {tacticsEffectText(cardText(row.card).text) && <p className="architect-effect">{tacticsEffectText(cardText(row.card).text)}</p>}
          {row.synergies.map(match => <div key={match.relationship.id}>
            <strong>{localize(match.relationship.title)}</strong>
            <p>{localize(match.relationship.mechanism)}</p>
            <ul>{match.relationship.conditions.map(condition => <li key={condition}>{localize(condition)}</li>)}</ul>
          </div>)}
          <Button variant="ghost" onClick={() => onDetails(row.card)}>{t("tacticsarchitect.open.card.details")}</Button>
        </details>
      </div>
    </article>)}</div>
  </section>;
}

function Improvements({ analysis, squad, deck, cards, onOpenProposal, onDetails }: {
  analysis: DeckAnalysis; squad: Build; deck: Build; cards: Card[];
  onOpenProposal: (deck: Build) => boolean; onDetails: CardDetails;
}) {
  useLocale();
  const proposals = useMemo(() => proposeDeckChanges(squad, deck, cards, analysis), [squad, deck, cards, analysis]);
  const [selected, setSelected] = useState<string>();
  const [failure, setFailure] = useState(false);
  const preview = proposals.find(proposal => proposal.key === selected);
  return <section className="architect-panel">
    <h2>{t("tacticsarchitect.deck.improvements")}</h2>
    <p className="architect-note">{t("tacticsarchitect.alternatives.are.ordered.by.documented.interactions.added.and.lost")}</p>
    {proposals.length === 0 && <p>{t("tacticsarchitect.no.supported.addition.or.legal.one.card.swap.found")}</p>}
    {proposals.map(proposal => <div className="architect-proposal" key={proposal.key}>
      <h3>{localize(proposal.remove ? t("tacticsarchitect.swap.p0.for.p1", { p0: proposal.remove.name, p1: proposal.add.card.name }) : t("tacticsarchitect.add.p0", { p0: proposal.add.card.name }))}</h3>
      <p>{proposal.gained.map(match => localize(match.relationship.title)).join(" · ")}</p>
      <p className="architect-note">{localize(proposal.legal ? "Passes composition checks" : "Preview only · deck remains incomplete")} · {proposal.lost.length} {t("tacticsarchitect.documented.interactions.lost")}</p>
      <Button aria-expanded={preview?.key === proposal.key} onClick={() => {
        setFailure(false); setSelected(preview?.key === proposal.key ? undefined : proposal.key);
      }}>{localize(preview?.key === proposal.key ? "Close preview" : "Preview changes")}</Button>
      {preview?.key === proposal.key && <div className="architect-preview">
        <ProposalPreview proposal={preview} original={deck} cards={cards} onDetails={onDetails} />
        {preview.legal && <Button variant="primary" onClick={() => setFailure(!onOpenProposal(preview.preview))}>
          {t("tacticsarchitect.save.a.copy.and.open.builder")}</Button>}
        {failure && <p role="alert">{t("tacticsarchitect.the.copy.could.not.be.saved.check.the.workspace")}</p>}
      </div>}
    </div>)}
  </section>;
}

function ProposalPreview({ proposal, original, cards, onDetails }: {
  proposal: DeckProposal; original: Build; cards: Card[]; onDetails: CardDetails;
}) {
  useLocale();
  return <>
    <div className="architect-compositions">
      {[original, proposal.preview].map((build, index) => <section key={index}>
        <h4>{localize(index ? "Proposal" : "Original")} · {localize(totalCards(build))} {t("matchsetupreview.cards")}</h4>
        <ul>{build.entries.map(entry => <li key={entry.cardId}>
          {localize(index === 0 && entry.cardId === proposal.remove?.id ? "− " : index === 1 && entry.cardId === proposal.add.card.id ? "+ " : "")}
          {cards.find(card => card.id === entry.cardId)?.name ?? entry.cardId} ×{entry.quantity}
        </li>)}</ul>
      </section>)}
    </div>
    <Button variant="ghost" onClick={() => onDetails(proposal.add.card)}>{t("guide.open")} {proposal.add.card.name}</Button>
    <h4>{t("tacticsarchitect.interactions.gained")}</h4>
    <p className="architect-note">{t("tacticsarchitect.playing.the.tactics.still.requires.the.card.in.hand")}</p>
    {proposal.gained.map(match => <div key={match.relationship.id}>
      <strong>{localize(match.relationship.title)}</strong>
      <p>{match.evidence.filter(ref => ref.card.kind === "unit").map(ref =>
        [ref.card.name, ...ref.sections].join(" · "),
      ).join(" / ")}</p>
      <p>{localize(match.relationship.mechanism)}</p>
      <ul>{match.relationship.conditions.map(condition => <li key={condition}>{localize(condition)}</li>)}</ul>
      <p className="architect-note">{localize(match.relationship.limits)}</p>
    </div>)}
    {proposal.lost.length > 0 && <><h4>{t("tacticsarchitect.interactions.lost")}</h4>
      <ul>{proposal.lost.map(match => <li key={match.relationship.id}>{localize(match.relationship.title)}</li>)}</ul>
    </>}
    <p className="architect-note">{t("tacticsarchitect.preview.only.the.original.deck.stays.as.saved")}</p>
  </>;
}
