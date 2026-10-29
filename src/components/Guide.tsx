import { Database, FileJson, ShieldCheck, WifiOff } from "lucide-react";
import rules from "../data/rules.json";
import { cards } from "../domain/catalog";
import { ExternalLink, SectionHeading } from "./ui";
export default function Guide({adminEnabled = import.meta.env.DEV}: {adminEnabled?: boolean}) {
  return (
    <>
      <SectionHeading
        eyebrow="DOCUMENTAZIONE / TRASPARENZA"
        title="GUIDA & FONTI"
      />
      <p className="page-intro">
        Uno spazio per costruire, con dati tracciabili e nessuna regola
        presunta.
      </p>
      <div className="guide-grid">
        <article className="guide-card">
          <WifiOff />
          <h2>Interamente locale</h2>
          <p>
            Font, immagini, logica e cataloghi sono inclusi nel sito.
            Le squadre e i deck vengono salvati nel tuo browser. Solo
            l’apertura volontaria di una fonte porta a un sito esterno.
          </p>
          <p>
            I salvataggi appartengono a questo browser e a questo indirizzo.
            Cambiare porta o browser crea uno spazio separato. Usa «Esporta
            tutto» per conservare un backup.
          </p>
        </article>
        <article className="guide-card">
          <Database />
          <h2>Cataloghi verificabili</h2>
          <p>
            I cataloghi iniziali contengono{" "}
            {cards.filter((card) => card.kind === "unit").length} Unit Cards e{" "}
            {cards.filter((card) => card.kind === "tactics").length} Tactics
            Cards, tutte dai dettagli web ufficiali Bandai consultati il 29 ottobre
            2026. Ogni codice ha una sola scheda e la sua immagine ufficiale,
            salvata nel progetto. Le voci e le varianti Demo della wiki sono rimosse.
          </p>
          {import.meta.env.DEV && adminEnabled && <p>
            Per aggiungere o correggere carte, apri <a className="text-link" href="#admin">Amministrazione</a>.
            Ogni carta richiede una fonte e la data di consultazione. Le modifiche vengono salvate nel browser e possono essere esportate in JSON.
            La raccolta originale e gli avvisi sono
            conservati in <code>data-sources/</code>;{" "}
            <code>npm run import:bandai</code> rigenera i cataloghi completi offline.
          </p>}
        </article>
        {import.meta.env.DEV && adminEnabled && <article className="guide-card">
          <FileJson /><h2>Modifica e backup dei dati</h2>
          <p>Nel pannello Amministrazione puoi modificare dati generali, statistiche, armi, abilità, fonti e immagini personali. «Salva scheda» aggiorna i cataloghi e i builder locali. Gli ID esistenti restano fissi per conservare le build.</p>
          <p>In «Colori delle fazioni» puoi scegliere un colore per ogni badge. Se una carta ha più fazioni, vengono mostrate separatamente; i colori si applicano anche nei builder.</p>
          <p>«Esporta backup» conserva modifiche, carte nascoste e colori delle fazioni; «Esporta catalogo» esporta tutte le schede visibili. Importare un catalogo aggiunge o aggiorna le schede per ID, mentre importare un backup ripristina l’insieme delle modifiche. I file del progetto restano invariati finché non sostituisci manualmente i JSON esportati.</p>
        </article>}
        <article className="guide-card">
          <ShieldCheck />
          <h2>Regole senza supposizioni</h2>
          <p>
            Gundam Assemble è un gioco di miniature Bandai, distinto dal Gundam
            Card Game TCG. Non usiamo le regole del TCG per squadre, deck o
            copie delle carte.
          </p>
          <p>
            I builder conservano selezioni e quantità. La legalità resta «non
            verificata» fino all’integrazione di regole ufficiali documentate. I
            dati assenti vengono indicati come non trascritti, mai come zero.
          </p>
        </article>
        <article className="guide-card">
          <FileJson />
          <h2>Importa, esporta, continua</h2>
          <p>
            Un file JSON di HANGAR contiene versione, identificatore del gioco e
            una o più build. L’importazione controlla il formato e aggiunge le
            build senza sovrascrivere quelle esistenti.
          </p>
          <p>
            Le carte assenti dal catalogo restano come riferimenti non risolti.
            Limiti tecnici: file da 2 MB, 500 build, 1.000 riferimenti per build
            e quantità fino a 9.999. Questi numeri non sono regole di gioco.
          </p>
        </article>
      </div>
      <section className="sources-panel">
        <p className="eyebrow">FONTI UFFICIALI CONSULTATE</p>
        <h2>Il punto di partenza è Bandai.</h2>
        {rules.sources.map((source) => (
          <div className="source-row" key={source.url}>
            <ExternalLink href={source.url}>{source.title}</ExternalLink>
            <span>Consultata il {source.checkedAt}</span>
          </div>
        ))}
        <ExternalLink href="https://global.bandai-hobby.net/en-us/site/gundam-assemble/">
          Sito ufficiale Gundam Assemble
        </ExternalLink>
        <p>
          Le liste ufficiali comprendono ST01, PA01, EX01 ed EX02. Sono trascritti
          codici, HP/VP/TL, tratti, armi, abilità ed effetti disponibili nel testo
          web. I valori esposti solo nelle immagini non sono tutti trascritti nei
          campi ricercabili: puoi leggerli nelle immagini ufficiali incluse.
          La pagina Rules/FAQ è accessibile;
          i documenti di regolamento non sono ancora integrati nei builder.
        </p>
      </section>
      <p className="legal-note">
        HANGAR è un progetto fan-made non ufficiale, non affiliato, approvato o
        sponsorizzato da Bandai. Gundam e i relativi marchi appartengono ai
        rispettivi titolari.
      </p>
    </>
  );
}
