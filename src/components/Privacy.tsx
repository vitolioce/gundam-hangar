import privacy from "../data/privacy.json";
import { themeStorageKey } from "../lib/theme";

export default function Privacy() {
  return <article className="privacy-notice" aria-labelledby="privacy-title">
    <header className="privacy-heading">
      <p className="eyebrow">HANGAR / YOUR DATA</p>
      <h1 id="privacy-title">Privacy &amp; Local Storage</h1>
      <p className="privacy-updated">Last updated: <time dateTime={privacy.updatedAt}>{new Intl.DateTimeFormat("en-GB",{dateStyle:"long",timeZone:"UTC"}).format(new Date(`${privacy.updatedAt}T00:00:00Z`))}</time></p>
      <p>HANGAR is a fan-made Gundam Assemble catalog and builder. This notice explains browser storage, website delivery, and your data protection rights. It applies to this version of the site.</p>
      <div className="privacy-highlights" aria-label="Privacy overview"><span>Builds saved on your device</span><span>No advertising or profiling scripts</span><span>No cloud build archive</span></div>
      <nav className="privacy-contents" aria-label="Privacy notice sections"><a href="#privacy-browser">Browser storage</a><a href="#privacy-delete">Delete local data</a><a href="#privacy-hosting">Hosting</a><a href="#privacy-rights">Your rights</a></nav>
    </header>

    <section aria-labelledby="privacy-controller">
      <h2 id="privacy-controller">1. Who is responsible</h2>
      <p>The data controller for this website is <strong>{privacy.controller}</strong>. For privacy questions or requests, contact <a href={`mailto:${privacy.email}`}>{privacy.email}</a>.</p>
    </section>

    <section aria-labelledby="privacy-browser">
      <h2 id="privacy-browser">2. What is saved in your browser</h2>
      <p>HANGAR uses <code>localStorage</code>, browser storage associated with the current website address. These application records are not automatically uploaded to {privacy.controller}, Vercel, or Bandai.</p>
      <div className="privacy-table-wrap" role="region" aria-label="Browser storage details" tabIndex={0}>
        <table><caption>Application storage on your device</caption><thead><tr><th scope="col">Storage entry</th><th scope="col">Contents and purpose</th><th scope="col">Retention</th></tr></thead><tbody>
          <tr><th scope="row"><code>hangar.archive.v1</code></th><td>Squads and tactics decks: locally generated build IDs, names, notes, selected card IDs, quantities, and creation/update dates. Used to reopen, edit, import, and export your builds.</td><td>No application expiry. Remains until deleted, reset, or cleared or evicted by your browser.</td></tr>
          <tr><th scope="row"><code>hangar.match-history.v1</code><br /><code>hangar.match.v1</code> (legacy)</th><td>Battle Companion: a snapshot of the selected squads and tactics, unit names and stats, HP, Energy, Upgrades, statuses, Timeline positions, phase/round, player scores, battle notes, recent action log, closure status/time, and up to 20 previous states for Undo. Closing a match clears Undo but keeps the result locally. The history keeps up to 50 matches (10 MB total), each with its own Undo history. Reset, new games and imports preserve earlier entries. Used to resume saved matches. Legacy saves remain readable; their original record is retained for recovery. Match files are imported/exported separately from build archives.</td><td>No application expiry. Remains until individually deleted, reset during storage recovery, or cleared or evicted by your browser. Closing a match does not delete its stored result.</td></tr>
          <tr><th scope="row"><code>hangar.catalog.v1</code></th><td>If present from local editing or an earlier version: card edits, custom cards, hidden-card IDs, faction colors, and personal images embedded in those records. The public build does not read or write this entry.</td><td>Remains on that browser and address until you remove it or the browser clears it.</td></tr>
          <tr><th scope="row"><code>{themeStorageKey}</code></th><td>Appearance preference for the Public Beta: Light, Dark, or System. Used to restore the selected theme when you return.</td><td>Remains until you change or clear it, or your browser removes it.</td></tr>
        </tbody></table>
      </div>
      <p>Filters, open dialogs, and the currently selected screen are otherwise held in memory while the app is open. Navigation uses URL fragments. Storage is separate for different browsers, devices, domains, and local development addresses. Private browsing or browser cleanup may remove saved data sooner.</p>
      <p>Names and notes are free text. Avoid entering sensitive information or other people’s personal data that is not needed for your builds.</p>
    </section>

    <section aria-labelledby="privacy-files">
      <h2 id="privacy-files">3. Imports, downloads, and messages</h2>
      <p>JSON files selected for import are read on your device. Exported backups are generated in your browser and downloaded to your chosen location. Where image editing is available locally, selected image files are also processed in the browser. These actions do not upload the files to the site operator.</p>
      <p>Downloaded files may contain names, notes, and any personal images included in the export. They remain wherever you save or share them. Clearing website storage does not delete downloaded files or copies you have sent to others.</p>
      <p>If you email the privacy contact, {privacy.controller} receives your email address, message, and any attachments you choose to send. They are used to handle your request and any necessary follow-up. Message delivery and storage also involve the email providers used by you and the controller.</p>
    </section>

    <section aria-labelledby="privacy-hosting">
      <h2 id="privacy-hosting">4. Vercel hosting and technical requests</h2>
      <p>The public site is hosted by Vercel Inc. Delivering pages and files involves technical data such as IP addresses, request paths, timestamps, browser information, and response status. Vercel may process operational and security records to deliver and protect the service. The app has no separate server-side archive of your builds. See <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noreferrer">Vercel’s Privacy Notice</a>.</p>
      <p>{privacy.controller} and the hosting/infrastructure providers involved in delivery or support may access relevant technical records where necessary. Authorities may receive information where disclosure is legally required.</p>
      <p>Vercel Web Analytics measures visits to the different sections of HANGAR without analytics cookies. Saved build identifiers in URL fragments are excluded from page view URLs. See <a href="https://vercel.com/docs/analytics/privacy-policy" target="_blank" rel="noreferrer">Vercel Web Analytics privacy information</a> for the data Vercel processes.</p>
      <p>Vercel’s global infrastructure may process technical data outside the EEA, including in the United States. Vercel describes the EU–US Data Privacy Framework for eligible transfers and contractual safeguards for other transfers. Applicable arrangements depend on the service and agreement. Contact {privacy.controller} for information about the safeguards relevant to this deployment; see <a href="https://vercel.com/legal/privacy-notice#how-we-transfer-your-information" target="_blank" rel="noreferrer">Vercel’s transfer information</a> and <a href="https://vercel.com/legal/dpa" target="_blank" rel="noreferrer">data-processing terms</a>.</p>
    </section>

    <section aria-labelledby="privacy-purpose">
      <h2 id="privacy-purpose">5. Purposes and legal grounds</h2>
      <ul>
        <li><strong>Providing requested functions:</strong> opening the site, maintaining your chosen builds, and processing imports/exports. Where personal data is involved, this supports the service you request under Article 6(1)(b) GDPR.</li>
        <li><strong>Security and reliability:</strong> necessary technical processing relies on legitimate interests in operating a secure, functioning website under Article 6(1)(f), balanced against users’ rights.</li>
        <li><strong>Correspondence and legal duties:</strong> answering voluntary enquiries relies on legitimate interests in responding; handling statutory privacy requests and other legal duties relies on Article 6(1)(c).</li>
      </ul>
      <p>Using build storage and providing free-text content are optional. Blocking browser storage may prevent persistent saves, but you can still browse the catalog. Technical request information is necessary to deliver an online page. HANGAR does not make automated decisions with legal or similarly significant effects.</p>
    </section>

    <section aria-labelledby="privacy-retention">
      <h2 id="privacy-retention">6. How long information is kept</h2>
      <ul>
        <li><strong>Browser records:</strong> as shown above, until you delete them or your browser removes them; the app has no scheduled expiry.</li>
        <li><strong>Downloaded exports:</strong> until you delete the copies from their storage locations.</li>
        <li><strong>Hosting and security records:</strong> provider-managed periods depend on the record type, Vercel plan, enabled features, and settings. Operational needs, incident investigation, and legal obligations determine any necessary longer retention. Vercel’s published runtime-log windows are not a universal period for all hosting data. Current settings can be requested from {privacy.controller}. See <a href="https://vercel.com/docs/logs/runtime#limits" target="_blank" rel="noreferrer">Vercel’s runtime-log documentation</a>.</li>
        <li><strong>Email enquiries:</strong> for the time needed to answer and close the request, plus any period necessary for legal obligations or establishing, exercising, or defending legal claims.</li>
      </ul>
    </section>

    <section aria-labelledby="privacy-delete">
      <h2 id="privacy-delete">7. How to access, export, or delete local data</h2>
      <ol>
        <li>Open <a href="/#library">My archive</a> and choose <strong>Export all</strong> to keep a copy. Individual builds can be opened, edited, exported, or deleted there.</li>
        <li>To remove all local HANGAR data, use your browser’s privacy/site-data settings, find this website address, and clear its stored site data. Make sure local storage or website data is included; clearing only cached images or history may not remove it.</li>
        <li>In <a href="/#match">Battle Companion</a>, choose <strong>Export match</strong> for a separate match backup. Use <strong>Match history</strong> to export or delete individual games after confirmation. Match data is independent of the build archive and is not included in “Export all”.</li>
        <li>If you use developer tools, open the storage/application panel for this website and remove <code>hangar.archive.v1</code>, <code>hangar.match-history.v1</code>, <code>hangar.match.v1</code> and, if present, <code>hangar.catalog.v1</code> and <code>{themeStorageKey}</code>. Reload the page afterwards.</li>
        <li>Delete downloaded backup files separately if you no longer want those copies.</li>
      </ol>
      <p>Clearing site data removes local builds and preferences for that address. It does not delete hosting records, email correspondence, or data on other devices. {privacy.controller} cannot remotely read, recover, or erase records that exist only in your browser.</p>
    </section>

    <section aria-labelledby="privacy-cookies">
      <h2 id="privacy-cookies">8. Cookies and external links</h2>
      <p>The application does not set advertising or profiling cookies. Its browser storage supports the functions described above. Strictly necessary storage for a service you request does not require a separate consent banner; it still requires clear information. See the <a href="https://www.garanteprivacy.it/faq/cookie" target="_blank" rel="noreferrer">Italian Data Protection Authority’s cookie guidance</a>.</p>
      <p>Fonts and card images are served with the site. Source links open external websites only when you choose to follow them; those websites apply their own privacy practices. Any future non-essential tracking features require a fresh assessment and, where required, prior consent and an updated notice.</p>
    </section>

    <section aria-labelledby="privacy-rights">
      <h2 id="privacy-rights">9. Your rights and how to contact us</h2>
      <p>Where the GDPR applies, and subject to its conditions, you may request access, correction, erasure, restriction, and data portability. You may object to processing based on legitimate interests for reasons relating to your situation. If processing relies on consent, you can withdraw it without affecting the lawfulness of earlier processing.</p>
      <p>Write to <a href={`mailto:${privacy.email}`}>{privacy.email}</a>. Requests are handled without undue delay, normally within one month. A permitted extension of up to two further months may be needed for complex or numerous requests; you will be informed within the first month. Only proportionate information needed to identify the relevant data or verify the request should be provided.</p>
      <p>You may complain to the <a href="https://www.garanteprivacy.it/" target="_blank" rel="noreferrer">Garante per la protezione dei dati personali</a> or your competent supervisory authority. Read the <a href="https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en" target="_blank" rel="noreferrer">European Commission’s explanation of your rights</a>.</p>
    </section>

    <section aria-labelledby="privacy-changes">
      <h2 id="privacy-changes">10. Changes to this notice</h2>
      <p>This page will be updated when features or processing practices change. The date above identifies the current version. For questions about local records or the hosting configuration, contact {privacy.controller} at the address above.</p>
    </section>
  </article>;
}
