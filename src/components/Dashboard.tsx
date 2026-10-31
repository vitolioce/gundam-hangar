import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Command,
  FileJson,
  Folder,
  Layers,
  Plus,
  Shield,
} from "lucide-react";
import type { Build, BuildKind, Card } from "../domain/schemas";
import { totalCards } from "../domain/builds";
import type { View } from "./App";
import HangarGraphic from "./HangarGraphic";
import { Button } from "./ui";

export default function Dashboard({
  cards,
  builds,
  navigate,
  create,
  open,
  onImport,
}: {
  cards: Card[];
  builds: Build[];
  navigate: (view: View) => void;
  create: (kind: BuildKind) => void;
  open: (build: Build) => void;
  onImport: () => void;
}) {
  const stats = [
    {
      title: "UNIT CARDS",
      value: cards.filter((card) => card.kind === "unit").length,
      caption: "Units in the catalog",
      icon: Shield,
      view: "units" as View,
    },
    {
      title: "TACTICS CARDS",
      value: cards.filter((card) => card.kind === "tactics").length,
      caption: "Tactics in the catalog",
      icon: Layers,
      view: "tactics" as View,
    },
    {
      title: "YOUR SQUADS",
      value: builds.filter((build) => build.kind === "squad").length,
      caption: "Saved squads",
      icon: Blocks,
      view: "library" as View,
    },
    {
      title: "YOUR DECKS",
      value: builds.filter((build) => build.kind === "deck").length,
      caption: "Saved tactics decks",
      icon: Command,
      view: "library" as View,
    },
  ];
  return (
    <>
      <div className="welcome-line">
        <div>
          <span className="eyebrow">YOUR COMMAND CENTER</span>
          <p>Welcome to the hangar.</p>
        </div>
        <span className="version-tag">WORKSPACE / 001</span>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span /> PREPARE FOR YOUR NEXT BATTLE
          </div>
          <h1>
            EVERY SQUAD.
            <br />
            ONE <em>STRATEGY.</em>
          </h1>
          <p>
            Explore the cards, assemble your squad, and
            <br className="desktop-break" /> build your next Tactics Deck.
          </p>
          <div className="hero-buttons">
            <Button variant="primary" onClick={() => create("squad")}>
              <Plus size={17} />
              Create a squad
              <ArrowUpRight size={16} />
            </Button>
            <Button variant="ghost" onClick={() => navigate("units")}>
              Explore the catalog
              <ArrowRight size={16} />
            </Button>
          </div>
          <div className="hero-footnote">
            <span>GUNDAM ASSEMBLE</span>
            <i /> MINIATURES TABLETOP GAME
          </div>
        </div>
        <HangarGraphic />
      </section>
      <div className="stats-grid">
        {stats.map(({ title, value, caption, icon: Icon, view }) => (
          <button
            className="stat-card"
            key={title}
            onClick={() => navigate(view)}
          >
            <div>
              <span className="eyebrow">{title}</span>
              <Icon size={18} strokeWidth={1.5} />
            </div>
            <strong>{String(value).padStart(2, "0")}</strong>
            <div>
              <span>{caption}</span>
              <ArrowUpRight size={15} />
            </div>
          </button>
        ))}
      </div>
      <div className="dashboard-section-title">
        <h2>FROM WORKSHOP TO BATTLEFIELD.</h2>
        <span className="eyebrow">CHOOSE WHERE TO START</span>
      </div>
      <div className="quick-grid">
        <button className="quick-card" onClick={() => create("squad")}>
          <div className="quick-top">
            <span className="quick-icon">
              <Blocks size={24} strokeWidth={1.4} />
            </span>
            <span className="mono">01 / SQUAD</span>
          </div>
          <h3>Assemble your squad</h3>
          <p>
            Choose your Unit Cards and shape{" "}
            <br />
            your next squad.
          </p>
          <span className="quick-link">
            Choose squad units
            <ArrowRight size={17} />
          </span>
          <span className="card-corner" />
        </button>
        <button className="quick-card" onClick={() => create("deck")}>
          <div className="quick-top">
            <span className="quick-icon">
              <Command size={24} strokeWidth={1.4} />
            </span>
            <span className="mono">02 / TACTICS</span>
          </div>
          <h3>Plan every move</h3>
          <p>
            Choose a squad, then its Tactics Cards{" "}
            <br />
            to support your strategy.
          </p>
          <span className="quick-link">
            Continue to tactics
            <ArrowRight size={17} />
          </span>
          <span className="card-corner" />
        </button>
        <button className="quick-card import-card" onClick={onImport}>
          <div className="quick-top">
            <span className="quick-icon">
              <FileJson size={24} strokeWidth={1.4} />
            </span>
            <span className="mono">03 / IMPORT</span>
          </div>
          <h3>Pick up where you left off</h3>
          <p>
            Import a HANGAR JSON file.{" "}
            <br />
            Your ideas, wherever you go.
          </p>
          <span className="quick-link">
            Import a file
            <ArrowDownToLine size={17} />
          </span>
          <span className="card-corner" />
        </button>
      </div>
      <div className="recent-heading">
        <h2>YOUR ARCHIVE</h2>
        <button className="text-link" onClick={() => navigate("library")}>
          View all
          <ArrowRight size={15} />
        </button>
      </div>
      {builds.length ? (
        <div className="recent-list">
          {builds.slice(0, 3).map((build) => (
            <button
              className="recent-build"
              key={build.id}
              onClick={() => open(build)}
            >
              {build.kind === "squad" ? (
                <Blocks size={19} />
              ) : (
                <Command size={19} />
              )}
              <strong>{build.name}</strong>
              <span>
                {totalCards(build)} {build.kind === "squad" ? "units" : "cards"}
              </span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </div>
      ) : (
        <div className="archive-preview">
          <Folder size={23} strokeWidth={1.2} />
          <div>
            <strong>Room for your next ideas.</strong>
            <p>The squads and decks you create will appear here.</p>
          </div>
          <span className="mono">NO BUILDS YET</span>
        </div>
      )}
      <div className="data-notice">
        <span className="notice-mark">i</span>
        <p>
          <strong>Traceable sources, no assumptions.</strong> The catalogs include {cards.filter(card => card.source.kind === "official" && !card.locallyEdited).length} cards from Bandai’s official web details, with sources and dates. Each Bandai code has a single entry with a local official image. Fields not yet transcribed are flagged in the details.
        </p>
        <button onClick={() => navigate("guide")}>
          Learn more
          <ArrowUpRight size={14} />
        </button>
      </div>
    </>
  );
}
