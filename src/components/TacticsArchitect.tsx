import { useEffect, useMemo, useState } from "react";
import { totalCards } from "../domain/builds";
import { drawProbabilitySeries, probabilityRatio } from "../domain/intelligence/draw-probability";
import { verifiedSynergyCatalog } from "../domain/intelligence/synergies";
import { analyzeTacticsDeck, proposeDeckChanges, type DeckAnalysis, type DeckProposal, type TacticsRow } from "../domain/intelligence/tactics-architect";
import type { Build, Card } from "../domain/schemas";
import { CardArtwork } from "./CardArtwork";
import { Button, SectionHeading } from "./ui";
import "../styles/tactics-architect.css";

type CardDetails = (card: Card) => void;
const areas = ["Deck Overview", "Deck Improvements", "Draw Probability"] as const;

export default function TacticsArchitect({ cards, builds, preferredSquadId, preferredDeckId, onDetails, onOpenProposal }: {
  cards: Card[]; builds: Build[]; preferredSquadId?: string; preferredDeckId?: string;
  onDetails: CardDetails; onOpenProposal: (deck: Build) => boolean;
}) {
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
    <SectionHeading eyebrow="Core Rulebook v1.2" title="Tactics Architect" />
    <p className="page-intro">Review a linked deck, compare evidence-based alternatives and calculate exact draw odds.</p>
    <div className="architect-panel architect-filters">
      <label>Squad<select aria-label="Squad" value={squad?.id ?? ""} onChange={event => {
        setSquadId(event.target.value); setDeckId(undefined);
      }}>
        {!squads.length && <option value="">No saved squads</option>}
        {squads.map(build => <option key={build.id} value={build.id}>{build.name}</option>)}
      </select></label>
      <label>Tactics deck<select aria-label="Tactics deck" value={deck?.id ?? ""} onChange={event => setDeckId(event.target.value)}>
        {!decks.length && <option value="">No linked decks</option>}
        {decks.map(build => <option key={build.id} value={build.id}>{build.name}</option>)}
      </select></label>
    </div>
    {!deck || !squad
      ? <p className="architect-note">Create a squad and linked deck in the Builder to analyze it here.</p>
      : !sources ? <p role="status">Checking card revisions…</p>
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
  const analysis = useMemo(() => analyzeTacticsDeck(squad, deck, cards, verified), [squad, deck, cards, verified]);
  return <>
    <nav className="architect-tabs" aria-label="Tactics Architect areas">
      {areas.map(item => <Button key={item} aria-pressed={item === area}
        variant={item === area ? "primary" : "secondary"} onClick={() => setArea(item)}>{item}</Button>)}
    </nav>
    {!verificationAvailable && <p role="status" className="architect-note">Card revision verification requires HTTPS or localhost. Composition and draw analysis are available.</p>}
    {area === "Deck Overview" && <DeckOverview analysis={analysis} onDetails={onDetails} />}
    {area === "Deck Improvements" && <Improvements analysis={analysis} squad={squad} deck={deck} cards={cards}
      onOpenProposal={onOpenProposal} onDetails={onDetails} />}
    {area === "Draw Probability" && <DrawProbability analysis={analysis} />}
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
    ...(absent ? [`${absent} with no printed cost`] : []), ...(unknown ? [`${unknown} unverified`] : [])].join(" · ") || "—";
}

function DeckOverview({ analysis, onDetails }: { analysis: DeckAnalysis; onDetails: CardDetails }) {
  const categories = ["Attack", "Command", "Response", "Unknown"] as const;
  const noMatch = analysis.selected.filter(row => !row.synergies.length);
  const covered = analysis.selected.filter(row => row.synergies.length);
  return <>
    <section className="architect-panel">
      <h2>Deck Overview</h2>
      <dl className="architect-stats">
        <div><dt>Cards</dt><dd>{analysis.total} / {analysis.required}</dd></div>
        <div><dt>Composition</dt><dd>{analysis.legal ? "Checks passed" : "Needs changes"}</dd></div>
        <div><dt>Signature cards</dt><dd>{analysis.selected.filter(row => row.signature).reduce((sum, row) => sum + row.quantity, 0)}</dd></div>
      </dl>
      <p className="architect-note">Builder composition checks cover size, copies, traits and Signature requirements. Scenario restrictions may also apply.</p>
      {analysis.issues.length > 0 && <details open={!analysis.legal}>
        <summary>Composition details</summary>
        <ul>{analysis.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul>
      </details>}
      <dl className="architect-stats">
        {categories.map(category => <div key={category}><dt>{category}</dt><dd>{
          analysis.selected.filter(row => row.category === category).reduce((sum, row) => sum + row.quantity, 0) +
          (category === "Unknown" ? analysis.unresolved : 0)
        }</dd></div>)}
      </dl>
      <dl className="architect-costs">
        <div><dt>Printed Timeline costs</dt><dd>{printedCosts(analysis.selected, "timeline")}</dd></div>
        <div><dt>Printed Energy costs</dt><dd>{printedCosts(analysis.selected, "energy")}</dd></div>
      </dl>
      {analysis.unresolved > 0 && <p className="architect-note">{analysis.unresolved} unresolved copies have no verified cost or card type.</p>}
      <details>
        <summary>Documented interactions in this deck ({covered.length})</summary>
        {covered.length ? <ul>{covered.map(row => <li key={row.card.id}>
          <strong>{row.card.name}</strong> · {row.synergies.map(match => match.relationship.title).join(" · ")}
        </li>)}</ul> : <p>No documented interactions for the current deck and squad.</p>}
      </details>
      {noMatch.length > 0 && <details>
        <summary>Cards without a documented interaction ({noMatch.length})</summary>
        <p className="architect-note">These cards may still be useful for the scenario or play style.</p>
        <ul>{noMatch.map(row => <li key={row.card.id}>{row.card.name}</li>)}</ul>
      </details>}
    </section>
    <TacticsExplorer rows={analysis.cards} onDetails={onDetails} />
  </>;
}

function TacticsExplorer({ rows, onDetails }: { rows: TacticsRow[]; onDetails: CardDetails }) {
  const [category, setCategory] = useState("");
  const [eligibility, setEligibility] = useState("eligible");
  const [synergy, setSynergy] = useState("");
  const visible = rows.filter(row => (!category || row.category === category) &&
    (!eligibility || row.eligibility.allowed === (eligibility === "eligible")) &&
    (!synergy || Boolean(row.synergies.length) === (synergy === "documented")));
  return <section className="architect-panel">
    <h2>Tactics explorer</h2>
    <div className="architect-filters">
      <label>Type<select aria-label="Type" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">All types</option>{["Attack", "Command", "Response", "Unknown"].map(item => <option key={item}>{item}</option>)}
      </select></label>
      <label>Eligibility<select aria-label="Eligibility" value={eligibility} onChange={event => setEligibility(event.target.value)}>
        <option value="eligible">Eligible</option><option value="ineligible">Ineligible</option><option value="">All cards</option>
      </select></label>
      <label>Interactions<select aria-label="Interactions" value={synergy} onChange={event => setSynergy(event.target.value)}>
        <option value="">All cards</option><option value="documented">Documented</option><option value="none">No annotation</option>
      </select></label>
    </div>
    <p className="architect-note" role="status">{visible.length} cards</p>
    <div className="architect-explorer">{visible.map(row => <article key={row.card.id}>
      <div className="architect-art"><CardArtwork card={row.card} /></div>
      <div>
        <h3>{row.card.name}</h3>
        <p className="architect-note">{row.category} · {row.quantity ? `In deck ×${row.quantity}` : "Outside deck"}{row.signature && ` · Signature: ${row.signature}`}</p>
        <p className="architect-note">{row.eligibility.allowed ? "Eligible." : "Ineligible."} {row.eligibility.reason}</p>
        <details><summary>Costs, effects and interactions</summary>
          <p>Timeline {printedCosts([{ ...row, quantity: 1 }], "timeline")} · Energy {printedCosts([{ ...row, quantity: 1 }], "energy")}</p>
          {row.card.text && <p className="architect-effect">{row.card.text}</p>}
          {row.synergies.map(match => <div key={match.relationship.id}>
            <strong>{match.relationship.title}</strong>
            <p>{match.relationship.mechanism}</p>
            <ul>{match.relationship.conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>
          </div>)}
          <Button variant="ghost" onClick={() => onDetails(row.card)}>Open card details</Button>
        </details>
      </div>
    </article>)}</div>
  </section>;
}

function Improvements({ analysis, squad, deck, cards, onOpenProposal, onDetails }: {
  analysis: DeckAnalysis; squad: Build; deck: Build; cards: Card[];
  onOpenProposal: (deck: Build) => boolean; onDetails: CardDetails;
}) {
  const proposals = useMemo(() => proposeDeckChanges(squad, deck, cards, analysis), [squad, deck, cards, analysis]);
  const [selected, setSelected] = useState<string>();
  const [failure, setFailure] = useState(false);
  const preview = proposals.find(proposal => proposal.key === selected);
  return <section className="architect-panel">
    <h2>Deck Improvements</h2>
    <p className="architect-note">Alternatives are ordered by documented interactions added and lost. Their value depends on the scenario and when you can play the card.</p>
    {proposals.length === 0 && <p>No supported addition or legal one-card swap found. Check composition issues in the overview.</p>}
    {proposals.map(proposal => <div className="architect-proposal" key={proposal.key}>
      <h3>{proposal.remove ? `Swap ${proposal.remove.name} for ${proposal.add.card.name}` : `Add ${proposal.add.card.name}`}</h3>
      <p>{proposal.gained.map(match => match.relationship.title).join(" · ")}</p>
      <p className="architect-note">{proposal.legal ? "Passes composition checks" : "Preview only · deck remains incomplete"} · {proposal.lost.length} documented interactions lost</p>
      <Button aria-expanded={preview?.key === proposal.key} onClick={() => {
        setFailure(false); setSelected(preview?.key === proposal.key ? undefined : proposal.key);
      }}>{preview?.key === proposal.key ? "Close preview" : "Preview changes"}</Button>
      {preview?.key === proposal.key && <div className="architect-preview">
        <ProposalPreview proposal={preview} original={deck} cards={cards} onDetails={onDetails} />
        {preview.legal && <Button variant="primary" onClick={() => setFailure(!onOpenProposal(preview.preview))}>
          Save a copy and open Builder
        </Button>}
        {failure && <p role="alert">The copy could not be saved. Check the workspace message for details.</p>}
      </div>}
    </div>)}
  </section>;
}

function ProposalPreview({ proposal, original, cards, onDetails }: {
  proposal: DeckProposal; original: Build; cards: Card[]; onDetails: CardDetails;
}) {
  return <>
    <div className="architect-compositions">
      {[original, proposal.preview].map((build, index) => <section key={index}>
        <h4>{index ? "Proposal" : "Original"} · {totalCards(build)} cards</h4>
        <ul>{build.entries.map(entry => <li key={entry.cardId}>
          {index === 0 && entry.cardId === proposal.remove?.id ? "− " : index === 1 && entry.cardId === proposal.add.card.id ? "+ " : ""}
          {cards.find(card => card.id === entry.cardId)?.name ?? entry.cardId} ×{entry.quantity}
        </li>)}</ul>
      </section>)}
    </div>
    <Button variant="ghost" onClick={() => onDetails(proposal.add.card)}>Open {proposal.add.card.name}</Button>
    <h4>Interactions gained</h4>
    <p className="architect-note">Playing the Tactics still requires the card in hand, a valid play window and an available Tactics play.</p>
    {proposal.gained.map(match => <div key={match.relationship.id}>
      <strong>{match.relationship.title}</strong>
      <p>{match.evidence.filter(ref => ref.card.kind === "unit").map(ref =>
        [ref.card.name, ...ref.sections].join(" · "),
      ).join(" / ")}</p>
      <p>{match.relationship.mechanism}</p>
      <ul>{match.relationship.conditions.map(condition => <li key={condition}>{condition}</li>)}</ul>
      <p className="architect-note">{match.relationship.limits}</p>
    </div>)}
    {proposal.lost.length > 0 && <><h4>Interactions lost</h4>
      <ul>{proposal.lost.map(match => <li key={match.relationship.id}>{match.relationship.title}</li>)}</ul>
    </>}
    <p className="architect-note">Preview only. The original deck stays as saved.</p>
  </>;
}

const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 4 });
function formatOdds(count: bigint, denominator: bigint) {
  const result = percent.format(probabilityRatio(count, denominator));
  if (count > 0n && result === "0%") return "<0.0001%";
  if (count < denominator && result === "100%") return ">99.9999%";
  return result;
}

function DrawProbability({ analysis }: { analysis: DeckAnalysis }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [draws, setDraws] = useState(String(Math.min(3, analysis.total)));
  const groups = useMemo(() => analysis.drawGroups.filter(group => selected.includes(group.key)), [analysis.drawGroups, selected]);
  const cap = Math.min(200, analysis.total);
  const value = draws.trim() === "" ? NaN : Number(draws);
  const valid = Number.isSafeInteger(value) && value >= 0 && Math.min(value, analysis.total) <= cap;
  const series = useMemo(() => groups.length && valid
    ? drawProbabilitySeries(analysis.total, groups.map(group => group.copies), cap)
    : [], [analysis.total, groups, cap, valid]);
  const result = valid ? series[Math.min(value, analysis.total)] : undefined;
  const interval = Math.max(1, Math.ceil(cap / 12));

  return <section className="architect-panel">
    <h2>Draw Probability</h2>
    <p className="architect-note">Exact odds for {analysis.total} copies drawn uniformly without replacement. Draws count cards.</p>
    {!analysis.legal && <p className="architect-note">These odds use the saved composition, which needs changes to pass Builder checks.</p>}
    {analysis.unresolved > 0 && <p className="architect-note">The {analysis.unresolved} unresolved copies count as other cards and cannot be selected.</p>}
    {analysis.total > cap && <p className="architect-note">For oversized archives, this view evaluates up to {cap} draws.</p>}
    {analysis.drawGroups.length ? <>
      <fieldset className="architect-draw-choices">
        <legend>Desired cards</legend>
        {analysis.drawGroups.map(group => <label key={group.key}>
          <input type="checkbox" checked={selected.includes(group.key)} onChange={event => {
            const checked = event.target.checked;
            setSelected(previous => checked ? [...previous, group.key] : previous.filter(key => key !== group.key));
          }} /> {group.card.name}{group.card.code ? ` · ${group.card.code}` : ""} ×{group.copies}
        </label>)}
      </fieldset>
      <label className="architect-draw-input">Number of cards drawn
        <input type="number" min={0} step={1} value={draws} onChange={event => setDraws(event.target.value)} />
      </label>
      {!valid && <p role="alert">Enter a whole number from 0 to {cap}.</p>}
      {result && <>
        <dl className="architect-stats" aria-live="polite">
          <div><dt>At least one selected card</dt><dd>{formatOdds(result.any, result.denominator)}</dd></div>
          <div><dt>At least one of each selected card</dt><dd>{formatOdds(result.all, result.denominator)}</dd></div>
          <div><dt>None of the selected cards</dt><dd>{formatOdds(result.none, result.denominator)}</dd></div>
        </dl>
        {value > analysis.total && <p className="architect-note">Using all {analysis.total} available cards.</p>}
        <table className="architect-odds">
          <caption>Odds by number of draws</caption>
          <thead><tr><th scope="col">Draws</th><th scope="col">At least one</th><th scope="col">Each selected</th><th scope="col">None</th></tr></thead>
          <tbody>{series.filter(row => row.draws % interval === 0 || row.draws === cap || row.draws === result.draws).map(row =>
            <tr key={row.draws} data-selected={row.draws === result.draws}>
              <th scope="row">{row.draws}</th>
              {(["any", "all", "none"] as const).map(field => <td key={field}>
                <span>{formatOdds(row[field], row.denominator)}</span>
                <span className="architect-odds-bar" aria-hidden="true"><span style={{
                  width: `${probabilityRatio(row[field], row.denominator) * 100}%`,
                }} /></span>
              </td>)}
            </tr>,
          )}</tbody>
        </table>
      </>}
      {!selected.length && <p className="architect-note">Select one or more cards to see draw odds.</p>}
    </> : <p>No identified Tactics copies to select.</p>}
  </section>;
}
