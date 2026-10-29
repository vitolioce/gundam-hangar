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
      caption: "Unità nel catalogo",
      icon: Shield,
      view: "units" as View,
    },
    {
      title: "TACTICS CARDS",
      value: cards.filter((card) => card.kind === "tactics").length,
      caption: "Tattiche nel catalogo",
      icon: Layers,
      view: "tactics" as View,
    },
    {
      title: "LE TUE SQUADRE",
      value: builds.filter((build) => build.kind === "squad").length,
      caption: "Schieramenti salvati",
      icon: Blocks,
      view: "library" as View,
    },
    {
      title: "I TUOI DECK",
      value: builds.filter((build) => build.kind === "deck").length,
      caption: "Tactics deck salvati",
      icon: Command,
      view: "library" as View,
    },
  ];
  return (
    <>
      <div className="welcome-line">
        <div>
          <span className="eyebrow">IL TUO CENTRO DI COMANDO</span>
          <p>Benvenuto nell’hangar.</p>
        </div>
        <span className="version-tag">WORKSPACE / 001</span>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span /> PREPARA LA TUA PROSSIMA BATTAGLIA
          </div>
          <h1>
            OGNI SQUADRA.
            <br />
            UNA <em>STRATEGIA.</em>
          </h1>
          <p>
            Esplora le carte, assembla la tua squadra e
            <br className="desktop-break" /> costruisci il tuo prossimo Tactics
            Deck.
          </p>
          <div className="hero-buttons">
            <Button variant="primary" onClick={() => create("squad")}>
              <Plus size={17} />
              Crea una squadra
              <ArrowUpRight size={16} />
            </Button>
            <Button variant="ghost" onClick={() => navigate("units")}>
              Esplora il catalogo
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
        <h2>DAL PROGETTO AL CAMPO.</h2>
        <span className="eyebrow">SCEGLI DA DOVE INIZIARE</span>
      </div>
      <div className="quick-grid">
        <button className="quick-card" onClick={() => create("squad")}>
          <div className="quick-top">
            <span className="quick-icon">
              <Blocks size={24} strokeWidth={1.4} />
            </span>
            <span className="mono">01 / SQUAD</span>
          </div>
          <h3>Assembla la tua squadra</h3>
          <p>
            Seleziona le Unit Cards e dai forma
            <br />
            al tuo prossimo schieramento.
          </p>
          <span className="quick-link">
            Apri Squad Builder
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
          <h3>Pianifica ogni mossa</h3>
          <p>
            Raccogli le Tactics Cards in un deck
            <br />
            da affiancare alla tua strategia.
          </p>
          <span className="quick-link">
            Apri Tactics Deck Builder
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
          <h3>Riparti dalla tua build</h3>
          <p>
            Importa un file JSON di HANGAR.
            <br />
            Le tue idee, sempre con te.
          </p>
          <span className="quick-link">
            Importa un file
            <ArrowDownToLine size={17} />
          </span>
          <span className="card-corner" />
        </button>
      </div>
      <div className="recent-heading">
        <h2>IL TUO ARCHIVIO</h2>
        <button className="text-link" onClick={() => navigate("library")}>
          Vedi tutto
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
                {totalCards(build)} {build.kind === "squad" ? "unità" : "carte"}
              </span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </div>
      ) : (
        <div className="archive-preview">
          <Folder size={23} strokeWidth={1.2} />
          <div>
            <strong>Spazio alle tue prossime idee.</strong>
            <p>Le squadre e i deck che crei appariranno qui.</p>
          </div>
          <span className="mono">NESSUNA BUILD, PER ORA</span>
        </div>
      )}
      <div className="data-notice">
        <span className="notice-mark">i</span>
        <p>
          <strong>Fonti tracciabili, nessuna supposizione.</strong> I cataloghi
          includono {cards.filter(card => card.source.kind === "official" && !card.locallyEdited).length} schede dai dettagli web ufficiali Bandai, con fonte e data.
          Ogni codice Bandai ha una sola scheda con immagine ufficiale locale.
          I campi non ancora trascritti sono segnalati nei dettagli.
        </p>
        <button onClick={() => navigate("guide")}>
          Scopri di più
          <ArrowUpRight size={14} />
        </button>
      </div>
    </>
  );
}
