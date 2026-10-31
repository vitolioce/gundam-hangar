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
          <h2>Build a squad and its tactics deck</h2>
          <p>
            Gundam Assemble is Bandai’s miniatures game, separate from the Gundam Card Game TCG. We do not use TCG rules for squads, decks, or card copies.
          </p>
          <p>
            Open Squad &amp; Tactics Builder. In step 1, choose a squad, add its units, and set the number required by your scenario. In step 2, create a deck explicitly linked to that squad. At least one available unit is required before deck creation. Different factions may be mixed. A unit card number can appear once, unless the unit has the Mass Produced trait; repeated units and their Timeline tokens must be physically distinguishable.
          </p>
          <p>A standard two-phase game requires exactly nine different tactics cards. Add three cards per phase beyond two (12 for three phases, 15 for four). Signature tactics need a squad unit with the exact matching signature title. Trait tactics need at least one squad unit with a matching trait. Unrestricted tactics can be chosen for any squad. Signature cards are optional.</p>
          <p>In step 2, generic tactics and cards unlocked by the selected squad appear automatically; “Show unavailable tactics” explains what other cards require. Use the deck selector to switch between alternative decks for the same squad. Changing the squad immediately rechecks every selected tactic. Incompatible selections remain visible until you remove or replace them. Card effect targeting is separate from deck eligibility: Signature effects can only use the matching allied unit.</p>
          <p>Click a unit’s faction badge to apply or remove that faction filter, just like its stat buttons. Unit details show exclusive Signature tactics with their images and a separate list of shared trait tactics. Open a related tactic’s details, then use “Back to unit” to return.</p>
          <p>Checks follow {rules.rulebook.title}, updated {rules.rulebook.updatedAt}, pp. 7–8 and 39–41. Scenario-specific restrictions, Carriers, and gameplay effects require manual review. Missing or edited source data is flagged.</p>
        </article>
        <article className="guide-card">
          <FileJson />
          <h2>Import, export, continue</h2>
          <p>
            A HANGAR JSON file contains a version, game identifier, and one or more builds. Exporting or duplicating a squad includes its linked decks; exporting or duplicating a deck includes its squad. Imports regenerate IDs and reconnect the imported builds without overwriting existing ones. Older files still load; link their decks to a squad to check eligibility. A deck imported without its squad stays unlinked. Deleting a squad preserves its decks and flags their missing link.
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
          The official lists cover ST01, PA01, EX01, and EX02. Codes, HP/VP/TL, traits, weapons, abilities, and effects are transcribed from the web details. Some values shown only in images are not transcribed into searchable fields; you can read them in the included official images. Composition rules were checked against the supplied Official Core Rulebook v1.0 (September 14, 2026), pp. 39–41.
        </p>
      </section>
      <p className="legal-note">
        HANGAR is an unofficial fan-made project, not affiliated with, approved, or sponsored by Bandai. Gundam and related trademarks belong to their respective owners.
      </p>
    </>
  );
}
