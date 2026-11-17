import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Blocks, Command, Crosshair, Folder, Layers, Network, Plus, Shield, Swords, Upload } from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
import type { Match } from "../domain/match";
import { summaryHash } from "../domain/navigation";
import { loadMatch } from "../lib/match-storage";
import { LEGACY_MATCH_KEY, MATCH_HISTORY_KEY } from "../lib/match-history";
import { watchLocalStorage } from "../lib/storage-snapshot";
import type { View } from "./App";
import { BuildPreview, BuildProgress } from "./BuildPreview";
import { Button } from "./ui";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import { analysisViews, followWorkspaceLink, NextSectionNavigation } from "./NextNavigation";
import changelog from "../data/changelog.json";
import "../styles/home-archive.css";

export default function Dashboard({ cards, builds, navigate, create, open, onPreview, onImport }: {
  cards: Card[]; builds: Build[]; navigate: (view: View) => void;
  create: (kind: BuildKind) => void; open: (build: Build) => void; onPreview: (build: Build) => void;
  onImport: () => void;
}) {
  const { modern, href } = useWorkspacePresentation();
  const [savedBattle, setSavedBattle] = useState<Match | null>(null);
  useEffect(() => {
    function refresh() {
      try { setSavedBattle(loadMatch(window.localStorage)?.match ?? null); }
      catch { setSavedBattle(null); }
    }
    refresh();
    return watchLocalStorage([MATCH_HISTORY_KEY, LEGACY_MATCH_KEY], refresh);
  }, []);
  const recent = [...builds].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const latest = recent[0];
  const recentSquads = recent.filter(build => build.kind === "squad").slice(0, 3);
  const recentBuilds = recent.slice(1).filter(build => !modern || build.kind === "deck").slice(0, 3);
  const stats = [
    { label: "Unit cards", value: cards.filter(card => card.kind === "unit").length, icon: Shield, view: "units" as View },
    { label: "Tactics cards", value: cards.filter(card => card.kind === "tactics").length, icon: Layers, view: "tactics" as View },
    { label: "Your squads", value: builds.filter(build => build.kind === "squad").length, icon: Blocks, view: "library" as View },
    { label: "Your decks", value: builds.filter(build => build.kind === "deck").length, icon: Command, view: "library" as View },
  ];
  return <div className="home-workspace">
    {modern ? <div className="next-home-heading">
      <img className="next-home-brand-art" src="/images/gundam-hangar.png" alt=""
        width={1733} height={907} decoding="async" />
      <div className="next-home-heading-content">
        <h1>Overview</h1><p>Build squads and prepare for battle.</p>
        {latest && <Button onClick={() => create("squad")}><Plus size={16} />New squad</Button>}
      </div>
    </div> : <div className="home-workspace-heading">
      <div><p className="eyebrow">YOUR COMMAND CENTER</p><h1>{latest ? "BACK IN THE HANGAR." : "YOUR NEXT SQUAD STARTS HERE."}</h1>
        <p>{latest ? "Pick up your latest build or prepare something new." : "Choose your units, explore their tactics, and make the strategy yours."}</p></div>
      {latest && <Button onClick={() => create("squad")}><Plus size={16} />New squad</Button>}
    </div>}
    {modern && <section className="next-home-archive" aria-labelledby="home-archive-heading">
      <div className="next-home-archive-heading">
        <h2 id="home-archive-heading">Saved squads</h2>
        <a className="button button-primary" href={href("library")}
          onClick={event => followWorkspaceLink(event, () => navigate("library"))}>
          <Folder size={16} aria-hidden="true" />My archive<ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      {recentSquads.length ? <ul className="next-recent-squads" aria-label="Recent squads">
        {recentSquads.map(squad => <li key={squad.id}>
          <a href={href("summary") + summaryHash(squad.id)}
            onClick={event => followWorkspaceLink(event, () => onPreview(squad))}>
            <Blocks size={17} aria-hidden="true" />
            <span>{squad.name}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </li>)}
      </ul> : <p>No saved squads yet.</p>}
    </section>}
    <div className="home-resume-grid">
      {latest ? <section className="home-resume-card" aria-label="Continue your latest build">
        <div className="home-resume-label"><span className="eyebrow">CONTINUE BUILDING</span><span>{latest.kind === "squad" ? "SQUAD" : "TACTICS DECK"}</span></div>
        <h2>{latest.name}</h2>
        <BuildProgress build={latest} cards={cards} builds={builds} />
        <BuildPreview build={latest} cards={cards} builds={builds} />
        <div className="home-resume-actions"><Button variant="primary" onClick={() => open(latest)}>Resume {latest.kind === "squad" ? "squad" : "deck"}<ArrowRight size={16} /></Button>
          {!modern && <button className="text-link" onClick={() => navigate("library")}>My archive<Folder size={15} /></button>}</div>
      </section> : <section className="home-resume-card home-first-build" aria-label="Create your first squad">
        {modern ? <><h2>Create your first squad</h2>
          <p>Add a unit to start building your squad and linked tactics deck.</p></> : <>
        <span className="home-empty-mark"><Blocks size={32} strokeWidth={1.2} /></span><h2>Room for your first idea.</h2>
        <p>Start with one unit. Switch to tactics whenever you want to explore a combination.</p></>}
        <div className="home-resume-actions"><Button variant="primary" onClick={() => create("squad")}><Plus size={16} />Create a squad</Button><Button onClick={onImport}><Upload size={16} />Import a build</Button></div>
      </section>}
      {savedBattle && <section className="home-battle-card" aria-label="Saved battle">
        <Swords size={24} /><span className="eyebrow">{savedBattle.closedAt || savedBattle.finished ? "LATEST BATTLE" : "BATTLE IN PROGRESS"}</span>
        <h2>{savedBattle.name}</h2><p>{savedBattle.squadName}</p>
        <div className="home-battle-score"><strong>{savedBattle.scores.me}<span>YOU</span></strong><span>:</span><strong>{savedBattle.scores.opponent}<span>OPPONENT</span></strong></div>
        <p>Phase {savedBattle.phase}/{savedBattle.phases} · round {savedBattle.round}/10</p>
        <Button onClick={() => navigate("match")}>{savedBattle.closedAt || savedBattle.finished ? "View battle" : "Resume battle"}<ArrowRight size={16} /></Button>
      </section>}
    </div>
    {recentBuilds.length > 0 && <section className="home-recent" aria-label={modern ? "Recent tactics decks" : "Recent builds"}>
      <div className="home-section-heading"><h2>{modern ? "Recent tactics decks" : "RECENT BUILDS"}</h2><button className="text-link" onClick={() => navigate("library")}>View all<ArrowRight size={15} /></button></div>
      <div className="home-recent-grid">{recentBuilds.map(build => <button key={build.id} className="home-recent-card" onClick={() => open(build)}>
        <span className="home-recent-kind">{build.kind === "squad" ? <Blocks size={16} /> : <Command size={16} />}{build.kind === "squad" ? "Squad" : "Tactics deck"}<ArrowUpRight size={16} /></span>
        <strong>{build.name}</strong><BuildProgress build={build} cards={cards} builds={builds} /><BuildPreview build={build} cards={cards} builds={builds} />
      </button>)}</div>
    </section>}
    <section className="home-tools" aria-label="Explore and manage">
      <div className="home-section-heading"><h2>EXPLORE & PREPARE</h2></div>
      <div className="home-tool-grid">{stats.map(({ label, value, icon: Icon, view }) => <button key={label} onClick={() => navigate(view)}><Icon size={19} /><span>{label}</span><strong>{value}</strong><ArrowUpRight size={15} /></button>)}</div>
      <div className="home-secondary-actions"><Button onClick={() => create("deck")}><Command size={16} />New tactics deck</Button><Button onClick={onImport}><Upload size={16} />Import JSON</Button><button className="text-link" onClick={() => navigate("guide")}>Guide & sources<ArrowRight size={15} /></button></div>
    </section>
    <section className="home-tools" aria-labelledby="home-analysis-heading">
      <div className="home-section-heading"><h2 id="home-analysis-heading">ANALYSIS TOOLS</h2></div>
      {modern ? <NextSectionNavigation view="overview" navigate={navigate} sections={analysisViews} label="Analysis tools" /> : <div className="home-secondary-actions">
        <Button onClick={() => navigate("attackLab")}><Crosshair size={16} />Attack Lab</Button>
        <Button onClick={() => navigate("synergy")}><Network size={16} />Synergy Analyzer</Button>
      </div>}
    </section>
    <section id="changelog" className="home-changelog" aria-labelledby="changelog-heading">
      <div className="home-section-heading"><h2 id="changelog-heading">CHANGELOG</h2></div>
      {changelog.map(({ date, title, changes }, index) => (
        <details key={`${date}-${title}`} open={index === 0}>
          <summary><strong>{title}</strong><time dateTime={date}>{date}</time></summary>
          <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
        </details>
      ))}
    </section>
    <p className="home-storage-note">Your builds stay in this browser. Export a backup from My archive to keep a separate copy.</p>
  </div>;
}
