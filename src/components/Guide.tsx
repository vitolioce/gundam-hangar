import { Database, FileJson, ShieldCheck, WifiOff } from "lucide-react";
import rules from "../data/rules.json";
import { cards } from "../domain/catalog";
import { ExternalLink, SectionHeading } from "./ui";
export default function Guide({adminEnabled = import.meta.env.DEV}: {adminEnabled?: boolean}) {
  return (
    <>
      <SectionHeading
        eyebrow="DOCUMENTATION / TRANSPARENCY"
        title="GUIDE & SOURCES"
      />
      <p className="page-intro">
        A place to build, with traceable data and no assumed rules.
      </p>
      <div className="guide-grid">
        <article className="guide-card">
          <WifiOff />
          <h2>Stored in your browser</h2>
          <p>
            Fonts, images, logic, and catalogs are included in the site. Squads and decks are saved in your browser. Only opening a source link takes you to an external site.
          </p>
          <p>
            Saved data belongs to this browser and address. Changing the port or browser creates a separate storage space. Use “Export all” to keep a backup.
          </p>
          <p><a className="text-link" href="/privacy/">Privacy &amp; Local Storage</a> explains what is stored, how to delete it, hosting, and your rights.</p>
        </article>
        <article className="guide-card">
          <Database />
          <h2>Traceable catalogs</h2>
          <p>
            The default catalogs contain{" "}
            {cards.filter((card) => card.kind === "unit").length} Unit Cards and{" "}
            {cards.filter((card) => card.kind === "tactics").length} Tactics Cards, all from Bandai’s official web details checked on October 29, 2026. Each code has one entry and its official image, saved in the project. Wiki entries and Demo variants have been removed.
          </p>
          {import.meta.env.DEV && adminEnabled && <p>
            To add or correct cards, open <a className="text-link" href="#admin">Administration</a>. Each card requires a source and date checked. Changes are saved in the browser and can be exported as JSON. Original captures and warnings are stored in <code>data-sources/</code>;{" "}
            <code>npm run import:bandai</code> regenerates the complete catalogs offline.
          </p>}
        </article>
        {import.meta.env.DEV && adminEnabled && <article className="guide-card">
          <FileJson /><h2>Edit and back up data</h2>
          <p>In the Administration panel you can edit general information, stats, weapons, abilities, sources, and personal images. “Save card” updates local catalogs and builders. Existing IDs stay fixed to preserve builds.</p>
          <p>Under “Faction colors”, choose a color for each badge. Cards with multiple factions display separate badges; colors also apply in the builders.</p>
          <p>“Export backup” preserves edits, hidden cards, and faction colors. “Export catalog” exports every visible card. A catalog import adds or updates cards by ID; a backup import restores the complete set of edits. Project files remain unchanged until you apply the exported site update.</p>
        </article>}
        <article className="guide-card">
          <ShieldCheck />
          <h2>Rules without assumptions</h2>
          <p>
            Gundam Assemble is Bandai’s miniatures game, separate from the Gundam Card Game TCG. We do not use TCG rules for squads, decks, or card copies.
          </p>
          <p>
            Builders preserve selections and quantities. Legality remains unverified until documented official rules are integrated. Missing data is shown as not transcribed, never as zero.
          </p>
        </article>
        <article className="guide-card">
          <FileJson />
          <h2>Import, export, continue</h2>
          <p>
            A HANGAR JSON file contains a version, game identifier, and one or more builds. Imports validate the format and add builds without overwriting existing ones.
          </p>
          <p>
            Cards missing from the catalog remain as unresolved references. Technical limits: 2 MB per file, 500 builds, 1,000 references per build, and quantities up to 9,999. These are not game rules.
          </p>
        </article>
      </div>
      <section className="sources-panel">
        <p className="eyebrow">OFFICIAL SOURCES CHECKED</p>
        <h2>It starts with Bandai.</h2>
        {rules.sources.map((source) => (
          <div className="source-row" key={source.url}>
            <ExternalLink href={source.url}>{source.title}</ExternalLink>
            <span>Checked on {source.checkedAt}</span>
          </div>
        ))}
        <ExternalLink href="https://global.bandai-hobby.net/en-us/site/gundam-assemble/">
          Official Gundam Assemble website
        </ExternalLink>
        <p>
          The official lists cover ST01, PA01, EX01, and EX02. Codes, HP/VP/TL, traits, weapons, abilities, and effects are transcribed from the web details. Some values shown only in images are not transcribed into searchable fields; you can read them in the included official images. The Rules/FAQ page is accessible; rule documents are not yet integrated into the builders.
        </p>
      </section>
      <p className="legal-note">
        HANGAR is an unofficial fan-made project, not affiliated with, approved, or sponsored by Bandai. Gundam and related trademarks belong to their respective owners.
      </p>
    </>
  );
}
