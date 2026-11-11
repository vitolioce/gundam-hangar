import { Database, FileJson, ShieldCheck, WifiOff } from "lucide-react";
import rules from "../data/rules.json";
import { cards } from "../domain/catalog";
import { ExternalLink, SectionHeading } from "./ui";
export default function Guide({
  adminEnabled = import.meta.env.DEV,
}: {
  adminEnabled?: boolean;
}) {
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
          <FileJson />
          <h2>Save, reset and close a match</h2>
          <p>
            Changes save automatically. Open “Match options” for save, reset,
            close, delete, import and export controls. “Delete match” removes
            the saved match and its Undo history after confirmation, while keeping
            your squads and decks. Export it first if you want a backup.
            “Save match” writes the current state
            again and confirms that it is saved in this browser. “Export match”
            creates a separate downloadable backup.
          </p>
          <p>
            “Reset match” starts a fresh game using the same squad/deck
            snapshots, scenario and phase count, without rereading the catalog.
            It resets scores, phase/round, Timeline, HP, Reserve, Energy,
            Upgrades, statuses, used tactics, notes and log. The opening tie
            roll is cleared. The previous game stays in Match history, with its
            own Undo history. New games and imported matches also keep earlier games.
          </p>
          <p>
            “Close match” permanently locks the current result after
            confirmation, even before the last phase. Record unscored Objectives
            first. It adds no points or TL costs and ends an active activation.
            The result remains saved and exportable, while gameplay, notes and
            Undo are disabled. Resetting a closed match creates a new game; it
            does not unlock the old result. An imported closed result stays read-only
            in its own history entry.
          </p>
        </article>
        <article className="guide-card">
          <ShieldCheck />
          <h2>Battle Companion</h2>
          <p>
            Open{" "}
            <a className="text-link" href="/battle-companion">
              Battle Companion
            </a>{" "}
            or choose “Start battle” in the builder. Select your squad, an
            optional linked tactics deck, and optionally an opponent squad. HP,
            VP and starting Timeline values are copied into a separate match
            snapshot. Later builder edits do not alter the match.
          </p>
          <p>
            Track both VP totals, ten Timeline spaces per phase, HP, Energy,
            Upgrades, Shields and statuses. Activate the top token in a stack;
            record the primary action and actual TL costs, then end the
            activation. Empty rounds can be skipped. Resolve scenario Objectives
            before ending a phase. Tokens keep their future positions; standard
            play has two phases.
          </p>
          <p>
            Confirm defeat once at 0 HP: the other player scores the unit’s VP,
            the token moves +2 TL, HP and statuses reset, and the unit returns
            to Reserve retaining Energy and Upgrades. It redeploys on its next
            activation. Shields reactivate at the start of an activation. Tied
            final scores go to the last player to act.
          </p>
          <p>
            Without opponent tokens, only your Timeline is tracked; record enemy
            activations and scores manually. Combat, card effects, distances,
            Carriers, and scenario exceptions remain table decisions. Undo
            restores the full previous state (20 actions); export/import a
            separate match JSON. Use Match history to resume, export or delete individual games.
            Up to 50 matches (10 MB total), each with its recent log and Undo states,
            stay in this browser under <code>hangar.match-history.v1</code>.
            Earlier <code>hangar.match.v1</code> saves remain readable.
          </p>
        </article>
        <article className="guide-card">
          <WifiOff />
          <h2>Stored in your browser</h2>
          <p>
            Fonts, images, logic, and catalogs are included in the site. Squads
            and decks are saved in your browser. Only opening a source link
            takes you to an external site.
          </p>
          <p>
            Saved data belongs to this browser and address. Changing the port or
            browser creates a separate storage space. Use “Export all” to keep a
            backup.
          </p>
          <p>
            <a className="text-link" href="/privacy/">
              Privacy &amp; Local Storage
            </a>{" "}
            explains what is stored, how to delete it, hosting, and your rights.
          </p>
        </article>
        <article className="guide-card">
          <Database />
          <h2>Traceable catalogs</h2>
          <p>
            The default catalogs contain{" "}
            {cards.filter((card) => card.kind === "unit").length} Unit Cards and{" "}
            {cards.filter((card) => card.kind === "tactics").length} Tactics
            Cards, all from Bandai’s official web details checked on October 29,
            2026. Each code has one entry and its official image, saved in the
            project. Wiki entries and Demo variants have been removed.
          </p>
          {import.meta.env.DEV && adminEnabled && (
            <p>
              To add or correct cards, open{" "}
              <a className="text-link" href="/admin">
                Administration
              </a>
              . Each card requires a source and date checked. Changes are saved
              in the browser and can be exported as JSON. Original captures and
              warnings are stored in <code>data-sources/</code>;{" "}
              <code>npm run import:bandai</code> regenerates the complete
              catalogs offline.
            </p>
          )}
        </article>
        {import.meta.env.DEV && adminEnabled && (
          <article className="guide-card">
            <FileJson />
            <h2>Edit and back up data</h2>
            <p>
              In the Administration panel you can edit general information,
              stats, weapons, abilities, sources, and personal images. “Save
              card” updates local catalogs and builders. Existing IDs stay fixed
              to preserve builds.
            </p>
            <p>
              Under “Faction colors”, choose a color for each badge. Cards with
              multiple factions display separate badges; colors also apply in
              the builders.
            </p>
            <p>
              “Export backup” preserves edits, hidden cards, and faction colors.
              “Export catalog” exports every visible card. A catalog import adds
              or updates cards by ID; a backup import restores the complete set
              of edits. Project files remain unchanged until you apply the
              exported site update.
            </p>
          </article>
        )}
        <article className="guide-card">
          <ShieldCheck />
          <h2>Build a squad and its tactics deck</h2>
          <p>
            Gundam Assemble is Bandai’s miniatures game, separate from the
            Gundam Card Game TCG. We do not use TCG rules for squads, decks, or
            card copies.
          </p>
          <p>
            Open Squad &amp; Tactics Builder. Open its settings summary to choose a squad and select
            its 3-unit or 5-unit format. After adding just one unit,
            switch to Tactics to start its linked deck. Move freely between
            the two tabs as you explore combinations; each keeps its filters.
            On a phone, the selection button at the bottom opens your cards,
            name, notes and composition checks. Close it to return to the catalog.
            Different factions
            may be mixed. A unit card number can appear once, unless the unit
            has the Mass Produced trait; repeated units and their Timeline
            tokens must be physically distinguishable.
          </p>
          <p>
            Squad size and game phases are independent settings. Select Game
            phases in the settings of either builder tab: 2 phases require 9 different tactics,
            3 require 12, 4 require 15, and 5 require 18. Each phase beyond the
            second adds 3 cards. Your selected units determine which cards are
            available. Signature tactics need a squad unit with the exact
            matching signature title. Trait tactics need at least one squad unit
            with a matching trait. Unrestricted tactics can be chosen for any
            squad. Signature cards are optional. While building, you can collect
            more tactics than required and save the draft at any size. The
            counter shows how many cards to add or remove before play;
            composition checks still require the linked squad’s target size.
          </p>
          <p>
            In Tactics, generic tactics and cards unlocked by the selected squad
            appear automatically; “Show unavailable tactics” explains what other
            cards require. Use the deck selector to switch between alternative
            decks for the same squad. Changing the squad immediately rechecks
            every selected tactic. Incompatible selections remain visible until
            you remove or replace them. Card effect targeting is separate from
            deck eligibility: Signature effects can only use the matching allied
            unit.
          </p>
          <p>
            Switch between Cards and Compact to compare artwork or concise
            card information. Compact is the default on phones. In card details,
            use “Enlarge card image” to read values in the original; sources and
            technical metadata are under “Source, data notes &amp; card information”.
            Unit Cards and Tactics Cards are browsing pages; add cards in the
            builder. Click a faction or Signature Tag badge to toggle the
            combined filter, just like the unit stat buttons. In Tactics Cards,
            a faction also includes Signature cards linked to units of that
            faction. Card badges show only the card’s own faction or Signature
            Tag; a linked unit’s faction is used for search only. Select a
            Signature Tag to narrow the results to that exact tag, or “Generic”
            for tactics without a faction or Signature Tag. These filters do not
            change deck eligibility. Unit badges also include all printed
            traits, such as pilot names and Mass Produced; click any of them or
            use the combined unit filter to find matching units. Unit details
            show exclusive Signature tactics with their images and a separate
            list of shared trait tactics. Open a related tactic’s details, then
            use “Back to unit” to return. “Save squad” and “Save deck”
            explicitly save to My archive and confirm a successful browser
            write; automatic saves remain enabled.
          </p>
          <p>
            Checks follow {rules.rulebook.title}, updated{" "}
            {rules.rulebook.updatedAt}, pp. 7–8 and 39–41. Scenario-specific
            restrictions, Carriers, and gameplay effects require manual review.
            Missing or edited source data is flagged.
          </p>
        </article>
        <article className="guide-card">
          <FileJson />
          <h2>Import, export, continue</h2>
          <p>
            A HANGAR JSON file contains a version, game identifier, and one or
            more builds. Exporting or duplicating a squad includes its linked
            decks; exporting or duplicating a deck includes its squad. Imports
            regenerate IDs and reconnect the imported builds without overwriting
            existing ones. Older files still load; link their decks to a squad
            to check eligibility. A deck imported without its squad stays
            unlinked. Deleting a squad preserves its decks and flags their
            missing link.
          </p>
          <p>
            Cards missing from the catalog remain as unresolved references.
            Technical limits: 2 MB per file, 500 builds, 1,000 references per
            build, and quantities up to 9,999. These are not game rules.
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
          The official lists cover ST01, PA01, EX01, and EX02. Codes, HP/VP/TL,
          traits, weapons, abilities, and effects are transcribed from the web
          details. Some values shown only in images are not transcribed into
          searchable fields; you can read them in the included official images.
          Composition rules were checked against the supplied Official Core
          Rulebook v1.0 (September 14, 2026), pp. 39–41.
        </p>
      </section>
      <p className="legal-note">
        HANGAR is an unofficial fan-made project, not affiliated with, approved,
        or sponsored by Bandai. Gundam and related trademarks belong to their
        respective owners.
      </p>
    </>
  );
}
