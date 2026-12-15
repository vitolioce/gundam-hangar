import { t, label as localize, localeStorageKey, getLocale } from "../i18n";
import { useState } from "react";
import { clearRetiredMatches } from "../lib/retired-matches";
import { useLocale } from "../i18n/react";
import privacy from "../data/privacy.json";
import { themeStorageKey } from "../lib/theme";
import { useWorkspacePresentation } from "./WorkspacePresentation";

export default function Privacy() {
  useLocale();
  const { href } = useWorkspacePresentation();
  const [matchRemoval, setMatchRemoval] = useState<"removed" | "unavailable">();
  function removeMatches() {
    if (!window.confirm(t("privacy.retired.matches.confirm"))) return;
    try {
      clearRetiredMatches(window.localStorage);
      setMatchRemoval("removed");
    } catch { setMatchRemoval("unavailable"); }
  }
  return <article className="privacy-notice" aria-labelledby="privacy-title">
    <header className="privacy-heading">
      <p className="eyebrow">{t("privacy.hangar.your.data")}</p>
      <h1 id="privacy-title">{t("common.privacy.local.storage")}</h1>
      <p className="privacy-updated">{t("privacy.last.updated")} <time dateTime={privacy.updatedAt}>{localize(new Intl.DateTimeFormat(getLocale() === "it" ? "it-IT" : "en-GB",{dateStyle:"long",timeZone:"UTC"}).format(new Date(`${privacy.updatedAt}T00:00:00Z`)))}</time></p>
      <p>{t("privacy.hangar.is.a.fan.made.gundam.assemble.catalog.and")}</p>
      <div className="privacy-highlights" aria-label={t("privacy.privacy.overview")}><span>{t("privacy.builds.saved.on.your.device")}</span><span>{t("privacy.no.advertising.or.profiling.scripts")}</span><span>{t("privacy.no.cloud.build.archive")}</span></div>
      <nav className="privacy-contents" aria-label={t("privacy.privacy.notice.sections")}><a href="#privacy-browser">{t("privacy.browser.storage")}</a><a href="#privacy-delete">{t("privacy.delete.local.data")}</a><a href="#privacy-hosting">{t("privacy.hosting")}</a><a href="#privacy-rights">{t("privacy.your.rights")}</a></nav>
    </header>

    <section aria-labelledby="privacy-controller">
      <h2 id="privacy-controller">{t("privacy.1.who.is.responsible")}</h2>
      <p>{t("privacy.the.data.controller.for.this.website.is")} <strong>{localize(privacy.controller)}</strong>{t("privacy.for.privacy.questions.or.requests.contact")} <a href={`mailto:${privacy.email}`}>{localize(privacy.email)}</a>.</p>
    </section>

    <section aria-labelledby="privacy-browser">
      <h2 id="privacy-browser">{t("privacy.2.what.is.saved.in.your.browser")}</h2>
      <p>{t("privacy.hangar.uses")} <code>localStorage</code>{t("privacy.browser.storage.associated.with.the.current.website.address.these")} {localize(privacy.controller)}{t("privacy.vercel.or.bandai")}</p>
      <div className="privacy-table-wrap" role="region" aria-label={t("privacy.browser.storage.details")} tabIndex={0}>
        <table><caption>{t("privacy.application.storage.on.your.device")}</caption><thead><tr><th scope="col">{t("privacy.storage.entry")}</th><th scope="col">{t("privacy.contents.and.purpose")}</th><th scope="col">{t("privacy.retention")}</th></tr></thead><tbody>
          <tr><th scope="row"><code>hangar.archive.v1</code></th><td>{t("privacy.squads.and.tactics.decks.locally.generated.build.ids.names")}</td><td>{t("privacy.no.application.expiry.remains.until.deleted.reset.or.cleared")}</td></tr>
          <tr><th scope="row"><code>hangar.match-history.v1</code><br /><code>hangar.match.v1</code> {t("privacy.legacy")}</th><td>{t("privacy.retired.matches.explanation")}</td><td>{t("privacy.no.application.expiry.remains.until.individually.deleted.reset.during")}</td></tr>
          <tr><th scope="row"><code>hangar.catalog.v1</code></th><td>{t("privacy.if.present.from.local.editing.or.an.earlier.version")}</td><td>{t("privacy.remains.on.that.browser.and.address.until.you.remove")}</td></tr>
          <tr><th scope="row"><code>{localeStorageKey}</code></th><td>{t("privacy.language.preference.english.or.italian.used.to.restore.your.selected")}</td><td>{t("privacy.remains.until.you.change.or.clear.it.or.your")}</td></tr>
          <tr><th scope="row"><code>{localize(themeStorageKey)}</code></th><td>{t("privacy.appearance.preference.for.the.public.beta.light.dark.or")}</td><td>{t("privacy.remains.until.you.change.or.clear.it.or.your")}</td></tr>
        </tbody></table>
      </div>
      <p>{t("privacy.filters.open.dialogs.and.the.currently.selected.screen.are")}</p>
      <p>{t("privacy.names.and.notes.are.free.text.avoid.entering.sensitive")}</p>
    </section>

    <section aria-labelledby="privacy-files">
      <h2 id="privacy-files">{t("privacy.3.imports.downloads.and.messages")}</h2>
      <p>{t("privacy.json.files.selected.for.import.are.read.on.your")}</p>
      <p>{t("privacy.downloaded.files.may.contain.names.notes.and.any.personal")}</p>
      <p>{t("privacy.if.you.email.the.privacy.contact")} {localize(privacy.controller)} {t("privacy.receives.your.email.address.message.and.any.attachments.you")}</p>
    </section>

    <section aria-labelledby="privacy-hosting">
      <h2 id="privacy-hosting">{t("privacy.4.vercel.hosting.and.technical.requests")}</h2>
      <p>{t("privacy.the.public.site.is.hosted.by.vercel.inc.delivering")} <a href="https://vercel.com/legal/privacy-notice" target="_blank" rel="noreferrer">{t("privacy.vercel.s.privacy.notice")}</a>.</p>
      <p>{localize(privacy.controller)} {t("privacy.and.the.hosting.infrastructure.providers.involved.in.delivery.or")}</p>
      <p>{t("privacy.vercel.web.analytics.measures.visits.to.the.different.sections")} <a href="https://vercel.com/docs/analytics/privacy-policy" target="_blank" rel="noreferrer">{t("privacy.vercel.web.analytics.privacy.information")}</a> {t("privacy.for.the.data.vercel.processes")}</p>
      <p>{t("privacy.vercel.s.global.infrastructure.may.process.technical.data.outside")} {localize(privacy.controller)} {t("privacy.for.information.about.the.safeguards.relevant.to.this.deployment")} <a href="https://vercel.com/legal/privacy-notice#how-we-transfer-your-information" target="_blank" rel="noreferrer">{t("privacy.vercel.s.transfer.information")}</a> {t("privacy.and")} <a href="https://vercel.com/legal/dpa" target="_blank" rel="noreferrer">{t("privacy.data.processing.terms")}</a>.</p>
    </section>

    <section aria-labelledby="privacy-purpose">
      <h2 id="privacy-purpose">{t("privacy.5.purposes.and.legal.grounds")}</h2>
      <ul>
        <li><strong>{t("privacy.providing.requested.functions")}</strong> {t("privacy.opening.the.site.maintaining.your.chosen.builds.and.processing")}</li>
        <li><strong>{t("privacy.security.and.reliability")}</strong> {t("privacy.necessary.technical.processing.relies.on.legitimate.interests.in.operating")}</li>
        <li><strong>{t("privacy.correspondence.and.legal.duties")}</strong> {t("privacy.answering.voluntary.enquiries.relies.on.legitimate.interests.in.responding")}</li>
      </ul>
      <p>{t("privacy.using.build.storage.and.providing.free.text.content.are")}</p>
    </section>

    <section aria-labelledby="privacy-retention">
      <h2 id="privacy-retention">{t("privacy.6.how.long.information.is.kept")}</h2>
      <ul>
        <li><strong>{t("privacy.browser.records")}</strong> {t("privacy.as.shown.above.until.you.delete.them.or.your")}</li>
        <li><strong>{t("privacy.downloaded.exports")}</strong> {t("privacy.until.you.delete.the.copies.from.their.storage.locations")}</li>
        <li><strong>{t("privacy.hosting.and.security.records")}</strong> {t("privacy.provider.managed.periods.depend.on.the.record.type.vercel")} {localize(privacy.controller)}{t("privacy.see")} <a href="https://vercel.com/docs/logs/runtime#limits" target="_blank" rel="noreferrer">{t("privacy.vercel.s.runtime.log.documentation")}</a>.</li>
        <li><strong>{t("privacy.email.enquiries")}</strong> {t("privacy.for.the.time.needed.to.answer.and.close.the")}</li>
      </ul>
    </section>

    <section aria-labelledby="privacy-delete">
      <h2 id="privacy-delete">{t("privacy.7.how.to.access.export.or.delete.local.data")}</h2>
      <ol>
        <li>{t("guide.open")} <a href={href("library")}>{t("buildsummary.my.archive")}</a> {t("privacy.and.choose")} <strong>{t("library.export.all")}</strong> {t("privacy.to.keep.a.copy.individual.builds.can.be.opened")}</li>
        <li>{t("privacy.to.remove.all.local.hangar.data.use.your.browser")}</li>
        <li>{t("privacy.retired.matches.scope")} <button type="button" className="button button-secondary" onClick={removeMatches}>{t("privacy.retired.matches.remove")}</button>
          {matchRemoval && <span role="status"> {t(matchRemoval === "removed" ? "privacy.retired.matches.removed" : "privacy.retired.matches.unavailable")}</span>}
        </li>
        <li>{t("privacy.if.you.use.developer.tools.open.the.storage.application")} <code>hangar.archive.v1</code>, <code>hangar.match-history.v1</code>, <code>hangar.match.v1</code> {t("privacy.and.if.present")} <code>hangar.catalog.v1</code> {t("privacy.and")} <code>{localize(themeStorageKey)}</code>{t("privacy.reload.the.page.afterwards")}</li>
        <li>{t("privacy.delete.downloaded.backup.files.separately.if.you.no.longer")}</li>
      </ol>
      <p>{t("privacy.clearing.site.data.removes.local.builds.and.preferences.for")} {localize(privacy.controller)} {t("privacy.cannot.remotely.read.recover.or.erase.records.that.exist")}</p>
    </section>

    <section aria-labelledby="privacy-cookies">
      <h2 id="privacy-cookies">{t("privacy.8.cookies.and.external.links")}</h2>
      <p>{t("privacy.the.application.does.not.set.advertising.or.profiling.cookies")} <a href="https://www.garanteprivacy.it/faq/cookie" target="_blank" rel="noreferrer">{t("privacy.italian.data.protection.authority.s.cookie.guidance")}</a>.</p>
      <p>{t("privacy.fonts.and.card.images.are.served.with.the.site")}</p>
    </section>

    <section aria-labelledby="privacy-rights">
      <h2 id="privacy-rights">{t("privacy.9.your.rights.and.how.to.contact.us")}</h2>
      <p>{t("privacy.where.the.gdpr.applies.and.subject.to.its.conditions")}</p>
      <p>{t("privacy.write.to")} <a href={`mailto:${privacy.email}`}>{localize(privacy.email)}</a>{t("privacy.requests.are.handled.without.undue.delay.normally.within.one")}</p>
      <p>{t("privacy.you.may.complain.to.the")} <a href="https://www.garanteprivacy.it/" target="_blank" rel="noreferrer">{t("privacy.garante.per.la.protezione.dei.dati.personali")}</a> {t("privacy.or.your.competent.supervisory.authority.read.the")} <a href="https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en" target="_blank" rel="noreferrer">{t("privacy.european.commission.s.explanation.of.your.rights")}</a>.</p>
    </section>

    <section aria-labelledby="privacy-changes">
      <h2 id="privacy-changes">{t("privacy.10.changes.to.this.notice")}</h2>
      <p>{t("privacy.this.page.will.be.updated.when.features.or.processing")} {localize(privacy.controller)} {t("privacy.at.the.address.above")}</p>
    </section>
  </article>;
}
