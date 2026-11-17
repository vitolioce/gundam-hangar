import { useEffect, useState } from "react";
import type { View } from "../domain/navigation";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import type { Build, Card } from "../domain/schemas";
import { listDamageWeapons } from "../domain/intelligence/damage-analysis";
import {
  assessApplicability, findSynergies, synergyCoverage, verifiedSynergyCatalog,
  type ConditionState, type SynergyCategory, type SynergyMatch,
} from "../domain/intelligence/synergies";
import { Button } from "./ui";
import AnalysisHeading from "./AnalysisHeading";
import "../styles/synergy-analyzer.css";

const categories = { internal: "Within a unit", team: "Between units", tactics: "With Tactics" } as const;
const evidenceStatus = { verified: "Verified", conditional: "Conditional", pending: "Needs verification" };
const applicability = {
  unknown: "Conditions still to confirm",
  declared: "Applicable under your stated conditions",
  blocked: "Conditions not met in this setup",
  unverified: "Awaiting official clarification",
};
type Weapons = Map<string, Awaited<ReturnType<typeof listDamageWeapons>>>;

async function loadSources(cards: Card[]) {
  const verified = await verifiedSynergyCatalog(cards);
  const weapons: Weapons = new Map(await Promise.all(verified.filter(card => card.kind === "unit")
    .map(async card => [card.id, await listDamageWeapons(card)] as const)));
  return { verified, weapons };
}

export default function SynergyAnalyzer({ cards, builds, preferredSquadId, preferredDeckId, onDetails, navigate }: {
  cards: Card[];
  builds: Build[];
  preferredSquadId?: string;
  preferredDeckId?: string;
  onDetails: (card: Card) => void;
  navigate: (view: View) => void;
}) {
  const [loaded, setLoaded] = useState<{ catalog: Card[]; sources?: Awaited<ReturnType<typeof loadSources>> }>();
  useEffect(() => {
    let current = true;
    loadSources(cards).then(
      sources => { if (current) setLoaded({ catalog: cards, sources }); },
      () => { if (current) setLoaded({ catalog: cards }); },
    );
    return () => { current = false; };
  }, [cards]);
  const available = loaded?.catalog === cards ? loaded : undefined;

  return <section className="analysis-tools synergy-analyzer">
    <AnalysisHeading view="synergy" navigate={navigate} />
    <p className="page-intro">Find combinations for a unit or saved squad and check what you need to use them at the table.</p>
    {!available && <p className="analysis-status" role="status">Checking card revisions…</p>}
    {available && !available.sources && <p className="analysis-status" role="alert">Card verification is unavailable. Open HANGAR over HTTPS or on localhost.</p>}
    {available?.sources && <SynergyWorkspace
      cards={cards} {...available.sources} builds={builds}
      preferredSquadId={preferredSquadId} preferredDeckId={preferredDeckId} onDetails={onDetails} navigate={navigate}
    />}
  </section>;
}

function SynergyWorkspace({ cards, verified, weapons, builds, preferredSquadId, preferredDeckId, onDetails, navigate }: {
  cards: Card[]; verified: Card[]; weapons: Weapons; builds: Build[];
  preferredSquadId?: string; preferredDeckId?: string; onDetails: (card: Card) => void;
  navigate: (view: View) => void;
}) {
  const { href } = useWorkspacePresentation();
  const [mode, setMode] = useState<"unit" | "squad">("unit");
  const [unitId, setUnitId] = useState<string>();
  const [squadId, setSquadId] = useState<string>();
  const [deckChoice, setDeckChoice] = useState<{ squadId: string; id: string }>();
  const [filter, setFilter] = useState<SynergyCategory | "all">("all");
  const [status, setStatus] = useState<keyof typeof evidenceStatus | "all">("all");
  const units = verified.filter(card => card.kind === "unit");
  const squads = builds.filter(build => build.kind === "squad");
  const unit = units.find(card => card.id === unitId) ?? units.find(card => card.code === "ST01-U04") ?? units[0];
  const squad = squads.find(build => build.id === (squadId ?? preferredSquadId)) ?? squads[0];
  const decks = builds.filter(build => build.kind === "deck" && build.squadId === squad?.id);
  const deckId = deckChoice?.squadId === squad?.id ? deckChoice?.id : preferredDeckId;
  const deck = decks.find(build => build.id === deckId);
  const { matches, skipped } = findSynergies({
    catalog: cards, verified,
    ...(mode === "unit" ? { unit } : { squad, deck }),
  });
  const filtered = matches.filter(({ relationship }) =>
    (filter === "all" || relationship.category === filter) &&
    (status === "all" || relationship.status === status),
  );
  const reliable = filtered.filter(match => match.relationship.status !== "pending");
  const pending = filtered.filter(match => match.relationship.status === "pending");
  const context = JSON.stringify([mode, unit?.id, squad?.id, squad?.entries, deck?.id, deck?.entries]);

  const hasSelection = mode === "unit" ? Boolean(unit) : Boolean(squad);
  return <>
    <div className="synergy-panel synergy-controls">
      <label>Analyze
        <select value={mode} onChange={event => { setMode(event.target.value as typeof mode); setFilter("all"); setStatus("all"); }}>
          <option value="unit">Single unit</option>
          <option value="squad">Saved squad</option>
        </select>
      </label>
      {mode === "unit" ? <label>Unit
        <select aria-label="Unit" value={unit?.id ?? ""} disabled={!units.length} onChange={event => setUnitId(event.target.value)}>
          {!units.length && <option value="">No verified units</option>}
          {units.map(card => <option value={card.id} key={card.id}>{card.name} · {card.code}</option>)}
        </select>
      </label> : <>
        <label>Squad
          <select aria-label="Squad" value={squad?.id ?? ""} disabled={!squads.length} onChange={event => setSquadId(event.target.value)}>
            {!squads.length && <option value="">No saved squads</option>}
            {squads.map(build => <option value={build.id} key={build.id}>{build.name}</option>)}
          </select>
        </label>
        {squad && <label>Tactics deck
          <select aria-label="Tactics deck" value={deck?.id ?? ""}
            onChange={event => setDeckChoice({ squadId: squad.id, id: event.target.value })}>
            <option value="">No deck · eligible candidates</option>
            {decks.map(build => <option value={build.id} key={build.id}>{build.name}</option>)}
          </select>
        </label>}
      </>}
    </div>
    {mode === "squad" && !squad ? <div className="analysis-status analysis-empty">
      <h2>No saved squads</h2>
      <p>Save a squad to explore combinations between its units and Tactics cards.</p>
      <a className="button button-secondary" href={href("squad")} onClick={event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        navigate("squad");
      }}>Open Squad Builder</a>
    </div> : !hasSelection ? <p className="analysis-status" role="status">No verified official units are available in this catalog.</p> : <>
      <div className="synergy-results-bar">
        <h2>Combinations</h2>
        <label>Category
          <select aria-label="Synergy category" value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
            <option value="all">All categories</option>
            {Object.entries(categories).filter(([key]) => mode === "squad" || key !== "team")
              .map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>
        <label>Evidence status
          <select value={status} onChange={event => setStatus(event.target.value as typeof status)}>
            <option value="all">All statuses</option>
            {Object.entries(evidenceStatus).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <p className="synergy-result-count" role="status">
        {filtered.length === matches.length ? matches.length : `${filtered.length} of ${matches.length}`} {matches.length === 1 ? "combination" : "combinations"}
        {pending.length > 0 && ` · ${pending.length} need verification`}
      </p>
      {skipped.length > 0 && <p className="analysis-status" role="status">No verified profiles applied to {skipped.join(", ")}.</p>}
      {!filtered.length && <div className="analysis-status analysis-empty">
        <h2>{matches.length ? "No combinations match these filters" : "No combinations found"}</h2>
        {matches.length ? <Button onClick={() => { setFilter("all"); setStatus("all"); }}>Clear filters</Button>
          : <p>{mode === "unit" ? "Try another unit or analyze a saved squad to include interactions between units." : "Try another squad or check the selected units in the Builder."}</p>}
      </div>}
      {reliable.length > 0 && <div className="synergy-grid">
        {reliable.map(match => <SynergyCard key={context + match.relationship.id} match={match} weapons={weapons} onDetails={onDetails} />)}
      </div>}
      {pending.length > 0 && <section className="synergy-pending" aria-labelledby="synergy-pending">
        <h2 id="synergy-pending">Needs verification</h2>
        <div className="synergy-grid">
          {pending.map(match => <SynergyCard key={context + match.relationship.id} match={match} weapons={weapons} onDetails={onDetails} />)}
        </div>
      </section>}
      <details className="synergy-coverage">
        <summary>Coverage and evidence</summary>
        <p className="synergy-note">Core Rulebook v1.2 · {synergyCoverage.units} Unit Cards and {synergyCoverage.tactics} Tactics reviewed. {synergyCoverage.validated} supported combinations across {synergyCoverage.tacticsWithSynergies} distinct Tactics cards. {synergyCoverage.pending} combinations await clarification.</p>
        {mode === "unit" && <p className="synergy-note">Tactics eligibility uses the selected unit alone. A saved squad can unlock additional cards.</p>}
      </details>
    </>}
  </>;
}

function SynergyCard({ match, weapons, onDetails }: { match: SynergyMatch; weapons: Weapons; onDetails: (card: Card) => void }) {
  const { relationship: item, evidence, partners, tactic } = match;
  const [conditions, setConditions] = useState<ConditionState[]>([]);
  const labels = tactic ? [...item.conditions, "The Tactics card is in hand and a Tactics play is available."] : item.conditions;
  const assessment = assessApplicability(match, conditions);
  const assessmentLabel = tactic?.deckSelected && tactic.deckState === "candidate" && assessment === "blocked"
    ? "Add this card to the selected deck to use this combination."
    : applicability[assessment];
  const confirmed = conditions.filter(condition => condition === "met").length;
  return <article className="synergy-panel synergy-card">
    <div className="synergy-labels">
      <span>{categories[item.category]}</span>
      <span className="synergy-evidence-status" data-evidence={item.status}>{evidenceStatus[item.status]}</span>
    </div>
    <h3>{item.title}</h3>
    <p className="synergy-benefit">{item.mechanism}</p>
    <ul className="synergy-evidence" aria-label="Cards involved">
      {evidence.map(({ card }) => {
        const image = card.images?.find(item => item.category === "official-bandai");
        return <li key={card.id}>
          <Button variant="secondary" onClick={() => onDetails(card)}>
            {image && <img src={image.src} alt="" width={28} height={36} loading="lazy" decoding="async" />}
            <span>{card.name}<small>{card.kind === "unit" ? "Unit" : "Tactics"} · {card.code}</small></span>
          </Button>
        </li>;
      })}
    </ul>
    {tactic && <p className="synergy-note">
      {!tactic.allowed ? "Ineligible in this squad" : tactic.deckState === "in-deck" ? "In selected deck" : tactic.deckSelected ? "Eligible addition to selected deck" : "Eligible Tactics candidate"}
    </p>}
    <p className="synergy-applicability" data-state={assessment} role="status">{assessmentLabel}</p>
    <details className="synergy-conditions">
      <summary>Activation requirements <small>{item.status === "pending" ? `${labels.length} to review` : `${confirmed}/${labels.length} confirmed`}</small></summary>
      {item.status === "pending" ? <ul>{labels.map(label => <li key={label}>{label}</li>)}</ul>
        : <ul className="synergy-condition-list">{labels.map((label, index) => <li key={label}><label>
          <span>{label}</span>
          <select value={conditions[index] ?? "unknown"} onChange={event => {
            const next = event.target.value as ConditionState;
            setConditions(previous => labels.map((_, i) => i === index ? next : previous[i] ?? "unknown"));
          }}>
            <option value="unknown">To confirm</option>
            <option value="met">Met</option>
            <option value="unmet">Not met</option>
          </select>
        </label></li>)}</ul>}
      {partners.length > 0 && <p className="synergy-note">Possible partners: {partners.map(card => card.name).join(", ")}.</p>}
      <p className="synergy-note">{item.limits}</p>
    </details>
    <details className="synergy-conditions">
      <summary>Card effects and sources</summary>
      <ul className="synergy-source-list">{evidence.map(({ card, sections }) => <li key={card.id}>
        <strong>{card.name}</strong>
        {sections.length > 0 && <p>{sections.join(" · ")}</p>}
        {weapons.get(card.id)?.filter(weapon => sections.includes(weapon.name)).map(weapon =>
          <p key={weapon.name}>{weapon.name} · {weapon.timelineCost} TL · Range {weapon.range.kind === "SP" ? "SP" : weapon.range.value} · Strength {weapon.strength}</p>,
        )}
      </li>)}</ul>
      {tactic && <p className="synergy-note">{tactic.allowed ? "Composition check passed." : "Ineligible in this squad."} {tactic.reason}</p>}
      <p className="synergy-note">Core Rulebook v1.2 · pp. {item.pages.join(", ")}</p>
    </details>
  </article>;
}
