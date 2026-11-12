import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Blocks, Command, Crosshair, Folder, Layers, Network, Plus, Shield, Swords, Upload } from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
import type { Match } from "../domain/match";
import { loadMatch } from "../lib/match-storage";
import type { View } from "./App";
import { BuildPreview, BuildProgress } from "./BuildPreview";
import { Button } from "./ui";
import changelog from "../data/changelog.json";
import "../styles/home-archive.css";

export default function Dashboard({ cards, builds, navigate, create, open, onImport }: {
  cards: Card[]; builds: Build[]; navigate: (view: View) => void;
  create: (kind: BuildKind) => void; open: (build: Build) => void; onImport: () => void;
}) {
  const [savedBattle, setSavedBattle] = useState<Match | null>(null);
  useEffect(() => {
    try { setSavedBattle(loadMatch(window.localStorage)?.match ?? null); }
    catch { /* Battle Companion provides recovery for unreadable match data. */ }
  }, []);
  const recent = [...builds].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const latest = recent[0];
  const stats = [
    { label: "Unit cards", value: cards.filter(card => card.kind === "unit").length, icon: Shield, view: "units" as View },
    { label: "Tactics cards", value: cards.filter(card => card.kind === "tactics").length, icon: Layers, view: "tactics" as View },
    { label: "Your squads", value: builds.filter(build => build.kind === "squad").length, icon: Blocks, view: "library" as View },
    { label: "Your decks", value: builds.filter(build => build.kind === "deck").length, icon: Command, view: "library" as View },
  ];
  return <div className="home-workspace">
    <div className="home-workspace-heading">
      <div><p className="eyebrow">YOUR COMMAND CENTER</p><h1>{latest ? "BACK IN THE HANGAR." : "YOUR NEXT SQUAD STARTS HERE."}</h1>
        <p>{latest ? "Pick up your latest build or prepare something new." : "Choose your units, explore their tactics, and make the strategy yours."}</p></div>
      {latest && <Button onClick={() => create("squad")}><Plus size={16} />New squad</Button>}
    </div>
    <div className="home-resume-grid">
      {latest ? <section className="home-resume-card" aria-label="Continue your latest build">
        <div className="home-resume-label"><span className="eyebrow">CONTINUE BUILDING</span><span>{latest.kind === "squad" ? "SQUAD" : "TACTICS DECK"}</span></div>
        <h2>{latest.name}</h2>
        <BuildProgress build={latest} cards={cards} builds={builds} />
        <BuildPreview build={latest} cards={cards} builds={builds} />
        <div className="home-resume-actions"><Button variant="primary" onClick={() => open(latest)}>Resume {latest.kind === "squad" ? "squad" : "deck"}<ArrowRight size={16} /></Button>
          <button className="text-link" onClick={() => navigate("library")}>My archive<Folder size={15} /></button></div>
      </section> : <section className="home-resume-card home-first-build" aria-label="Create your first squad">
        <span className="home-empty-mark"><Blocks size={32} strokeWidth={1.2} /></span><h2>Room for your first idea.</h2>
        <p>Start with one unit. Switch to tactics whenever you want to explore a combination.</p>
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
    {recent.length > 1 && <section className="home-recent" aria-label="Recent builds">
      <div className="home-section-heading"><h2>RECENT BUILDS</h2><button className="text-link" onClick={() => navigate("library")}>View all<ArrowRight size={15} /></button></div>
      <div className="home-recent-grid">{recent.slice(1, 4).map(build => <button key={build.id} className="home-recent-card" onClick={() => open(build)}>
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
      <div className="home-secondary-actions">
        <Button onClick={() => navigate("attackLab")}><Crosshair size={16} />Attack Lab</Button>
        <Button onClick={() => navigate("synergy")}><Network size={16} />Synergy Analyzer</Button>
      </div>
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
