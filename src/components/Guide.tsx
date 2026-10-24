import { Database, FileJson, ShieldCheck, WifiOff } from "lucide-react";
import rules from "../data/rules.json";
import { ExternalLink, SectionHeading } from "./ui";
export default function Guide() {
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
            HANGAR non usa backend, autenticazione o database remoto. Font,
            icone, logica e cataloghi vengono serviti dal progetto locale. Solo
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
            Unit Cards e Tactics Cards sono letti da due file JSON locali. I
            cataloghi iniziali sono vuoti: non è stato possibile verificare
            integralmente il testo delle singole carte, perciò non sono stati
            inseriti dati dimostrativi.
          </p>
          <p>
            Per aggiungere carte, modifica <code>src/data/units.json</code> o{" "}
            <code>src/data/tactics.json</code> seguendo il README, poi esegui{" "}
            <code>npm run validate:data</code>. Ogni carta richiede una fonte e
            la data di verifica.
          </p>
        </article>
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
          Il comunicato conferma l’identità del gioco e l’esistenza di Unit
          Cards e Tactics Cards; non è usato per dedurre statistiche o vincoli
          di composizione. Le pagine delle carte e della guida hanno restituito
          un errore di accesso durante la verifica.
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
