import { useState } from "react";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import type { Build, Card } from "../domain/schemas";
import { verifiedSynergyCatalog } from "../domain/intelligence/synergies";
import {
  analyzeSquadWeakness, loadWeaknessProfiles, type WeaknessGroup, type WeaknessObservation,
} from "../domain/intelligence/squad-weakness";
import { Button, SectionHeading } from "./ui";
import "../styles/squad-weakness.css";

const groups: Record<WeaknessGroup, string> = {
  offense: "Offense", defense: "Defense", mobility: "Mobility & Control", dependencies: "Tactical Dependencies",
};

export default function SquadWeaknessDetector({ cards, builds, preferredSquadId, preferredDeckId }: {
  cards: Card[]; builds: Build[]; preferredSquadId?: string; preferredDeckId?: string;
}) {
  const { href } = useWorkspacePresentation();
  const [squadId, setSquadId] = useState(preferredSquadId);
  const [deckId, setDeckId] = useState(preferredDeckId ?? "");
  const squads = builds.filter(build => build.kind === "squad");
  const squad = squads.find(item => item.id === squadId) ?? squads[0];
  const decks = builds.filter(build => build.kind === "deck" && build.squadId === squad?.id);
  const deck = decks.find(item => item.id === deckId);

  return <section className="weakness-tool">
    <SectionHeading eyebrow="Analysis tools" title="Squad Weakness Detector" />
    <p className="page-intro">See where your squad might rely on a specific unit, range or Tactics card, and what you can do about it.</p>
    {squad ? <>
      <div className="weakness-panel weakness-controls">
        <label>Saved squad
          <select value={squad.id} onChange={event => { setSquadId(event.target.value); setDeckId(""); }}>
            {squads.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>Linked Tactics deck
          <select value={deck?.id ?? ""} onChange={event => setDeckId(event.target.value)}>
            <option value="">Unit effects only</option>
            {decks.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <Review key={JSON.stringify([squad, deck])} squad={squad} deck={deck} cards={cards} builds={builds} />
    </> : <div className="weakness-panel">
      <p>Save a squad before running an analysis.</p>
      <a href={href("squad")} className="button button-secondary">Open Squad &amp; Tactics Builder</a>
    </div>}
  </section>;
}

type Report = Awaited<ReturnType<typeof analyzeSquadWeakness>>;

function Review({ squad, deck, cards, builds }: { squad: Build; deck?: Build; cards: Card[]; builds: Build[] }) {
  const [run, setRun] = useState<{ catalog: Card[]; report?: Report; error?: string }>();
  const current = run?.catalog === cards ? run : undefined;
  const report = current?.report;
  const loading = Boolean(current && !report && !current.error);

  async function analyze() {
    setRun({ catalog: cards });
    try {
      const verified = await verifiedSynergyCatalog(cards);
      const profiles = await loadWeaknessProfiles(verified);
      const report = await analyzeSquadWeakness({ squad, deck, catalog: cards, builds, verified, profiles });
      setRun(previous => previous?.catalog === cards ? { catalog: cards, report } : previous);
    } catch {
      const error = globalThis.crypto?.subtle ? "The squad analysis could not be completed. Try again."
        : "Card verification requires HTTPS or localhost.";
      setRun(previous => previous?.catalog === cards ? { catalog: cards, error } : previous);
    }
  }

  const priorities = report?.observations.filter(item => item.attention) ?? [];
  return <>
    <Button type="button" disabled={loading} onClick={analyze}>{loading ? "Analyzing…" : "Analyze squad"}</Button>
    {loading && <p className="weakness-note" role="status">Checking card revisions and evaluating the selection…</p>}
    {current?.error && <p role="alert">{current.error}</p>}
    {report && <div className="weakness-results">
      <div className="weakness-panel weakness-summary">
        <p role="status">{report.known}/{report.total} selected unit copies verified · {report.required} required
          {report.deckCoverage && <> · {report.deckCoverage.known}/{report.deckCoverage.total} selected Tactics verified</>}</p>
        {report.total !== report.required && <p>Squad size differs from its configured size. Results describe the current selection.</p>}
        {!report.squadLegal && report.total === report.required && <p>The squad has composition issues. Review it in the Builder before play.</p>}
        {report.deckCoverage && !report.deckCoverage.legal && <p>The selected deck has composition issues. Treat its options as provisional.</p>}
        {report.skipped.length > 0 && <p className="weakness-note">Cards without verified data: {report.skipped.join(", ")}.</p>}
        <p className="weakness-note">Verified describes the evidence. Conditions such as terrain, current Shields and cards in hand affect what you can use in play.</p>
        <h2>Needs attention</h2>
        {priorities.length ? <ul>{priorities.map(item => <li key={item.id}>
          <a href={`#weakness-${item.id}`}>{item.title}</a>
        </li>)}</ul> : <p>No priority observations supported by the current data. Unmodeled effects and game state can still affect the matchup.</p>}
      </div>
      <div className="weakness-groups">
        {(Object.keys(groups) as WeaknessGroup[]).map(group => {
          const observations = report.observations.filter(item => item.group === group);
          return <section key={group} className="weakness-group">
            <h2>{groups[group]}</h2>
            {observations.length ? observations.map(item => <Observation item={item} key={item.id} />)
              : <p className="weakness-note">No observation supported for this selection.</p>}
          </section>;
        })}
      </div>
    </div>}
  </>;
}

function Observation({ item }: { item: WeaknessObservation }) {
  return <article className="weakness-panel weakness-observation" id={`weakness-${item.id}`}>
    <h3>{item.title}</h3>
    <p className="weakness-confidence" data-confidence={item.confidence}>{item.confidence}</p>
    <p><strong>Why it matters</strong> {item.impact}</p>
    <details>
      <summary>Evidence, options and limitations</summary>
      <div className="weakness-details">
        <h4>Evidence</h4>
        <ul>{item.evidence.map((line, index) => <li key={index}>{line}</li>)}</ul>
        {item.actions.length > 0 && <>
          <h4>What you can do</h4>
          <ul>{item.actions.map(action => <li key={action}>{action}</li>)}</ul>
        </>}
        <h4>Limitations</h4>
        <p>{item.limitations}</p>
      </div>
    </details>
  </article>;
}
