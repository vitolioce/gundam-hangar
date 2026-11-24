import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { Database, FileJson, ShieldCheck, WifiOff } from "lucide-react";
import rules from "../data/rules.json";
import { cards } from "../domain/catalog";
import { ExternalLink, SectionHeading } from "./ui";
import { useWorkspacePresentation } from "./WorkspacePresentation";
export default function Guide({
  adminEnabled = import.meta.env.DEV,
}: {
  adminEnabled?: boolean;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  return (
    <>
      <SectionHeading
        eyebrow={t("guide.documentation.transparency")}
        title={t("guide.guide.sources")}
      />
      <p className="page-intro">
        {t("guide.a.place.to.build.with.traceable.data.and.no")}</p>
      <div className="guide-grid">
        <article className="guide-card">
          <FileJson />
          <h2>{t("guide.save.reset.and.close.a.match")}</h2>
          <p>
            {t("guide.changes.save.automatically.open.match.options.for.save.reset")}</p>
          <p>
            {t("guide.reset.match.starts.a.fresh.game.using.the.same")}</p>
          <p>
            {t("guide.close.match.permanently.locks.the.current.result.after.confirmation")}</p>
        </article>
        <article className="guide-card">
          <ShieldCheck />
          <h2>{t("guide.battle.companion")}</h2>
          <p>
            {t("guide.open")}{" "}
            <a className="text-link" href={href("match")}>
              {t("guide.battle.companion")}</a>{" "}
            {t("guide.or.choose.start.battle.in.the.builder.select.your")}</p>
          <p>
            {t("guide.track.both.vp.totals.ten.timeline.spaces.per.phase")}</p>
          <p>
            {t("guide.confirm.defeat.once.at.0.hp.the.other.player")}</p>
          <p>
            {t("guide.without.opponent.tokens.only.your.timeline.is.tracked.record")}<code>hangar.match-history.v1</code>{t("guide.earlier")}<code>hangar.match.v1</code> {t("guide.saves.remain.readable")}</p>
        </article>
        <article className="guide-card">
          <WifiOff />
          <h2>{t("guide.stored.in.your.browser")}</h2>
          <p>
            {t("guide.fonts.images.logic.and.catalogs.are.included.in.the")}</p>
          <p>
            {t("guide.saved.data.belongs.to.this.browser.and.address.changing")}</p>
          <p>
            <a className="text-link" href={`${href("overview").replace(/\/$/, "")}/privacy/`}>
              {t("common.privacy.local.storage")}</a>{" "}
            {t("guide.explains.what.is.stored.how.to.delete.it.hosting")}</p>
        </article>
        <article className="guide-card">
          <Database />
          <h2>{t("guide.traceable.catalogs")}</h2>
          <p>
            {t("guide.the.default.catalogs.contain")}{" "}
            {cards.filter((card) => card.kind === "unit").length} {t("guide.unit.cards.and")}{" "}
            {cards.filter((card) => card.kind === "tactics").length} {t("guide.tactics.cards.st01.pa01.ex01.and.ex02.use.bandai")}</p>
          {import.meta.env.DEV && adminEnabled && (
            <p>
              {t("guide.to.add.or.correct.cards.open")}{" "}
              <a className="text-link" href={href("admin")}>
                {t("guide.administration")}</a>
              {t("guide.each.card.requires.a.source.and.date.checked.changes")}<code>data-sources/</code>;{" "}
              <code>npm run import:bandai</code> {t("guide.regenerates.the.complete.catalogs.offline")}</p>
          )}
        </article>
        {import.meta.env.DEV && adminEnabled && (
          <article className="guide-card">
            <FileJson />
            <h2>{t("guide.edit.and.back.up.data")}</h2>
            <p>
              {t("guide.in.the.administration.panel.you.can.edit.general.information")}</p>
            <p>
              {t("guide.under.faction.colors.choose.a.color.for.each.badge")}</p>
            <p>
              {t("guide.export.backup.preserves.edits.hidden.cards.and.faction.colors")}</p>
          </article>
        )}
        <article className="guide-card">
          <ShieldCheck />
          <h2>{t("guide.build.a.squad.and.its.tactics.deck")}</h2>
          <p>
            {t("guide.gundam.assemble.is.bandai.s.miniatures.game.separate.from")}</p>
          <p>
            {t("guide.open.squad.tactics.builder.open.its.settings.summary.to")}</p>
          <p>
            {t("guide.squad.size.and.game.phases.are.independent.settings.select")}</p>
          <p>
            {t("guide.in.tactics.generic.tactics.and.cards.unlocked.by.the")}</p>
          <p>
            {t("guide.switch.between.cards.and.compact.to.compare.artwork.or.2")}</p>
          <p>
            {t("guide.checks.follow")}{localize(rules.rulebook.title)}{t("guide.updated")}{" "}
            {localize(rules.rulebook.updatedAt)}{t("guide.pp.7.8.and.39.41.scenario.specific.restrictions")}</p>
        </article>
        <article className="guide-card">
          <FileJson />
          <h2>{t("guide.import.export.continue")}</h2>
          <p>
            {t("guide.a.hangar.json.file.contains.a.version.game.identifier")}</p>
          <p>
            {t("guide.cards.missing.from.the.catalog.remain.as.unresolved.references")}</p>
        </article>
      </div>
      <section className="sources-panel">
        <p className="eyebrow">{t("guide.official.sources.checked")}</p>
        <h2>{t("guide.it.starts.with.bandai")}</h2>
        {rules.sources.map((source) => (
          <div className="source-row" key={source.url}>
            <ExternalLink href={source.url}>{localize(source.title)}</ExternalLink>
            <span>{t("catalog.checked.on")} {localize(source.checkedAt)}</span>
          </div>
        ))}
        <ExternalLink href="https://global.bandai-hobby.net/en-us/site/gundam-assemble/">
          {t("guide.official.gundam.assemble.website")}</ExternalLink>
        <p>
          {t("guide.dx01.scans.include.reinforcements.a.transformed.form.and.carriers")}</p>
      </section>
      <p className="legal-note">
        {t("guide.hangar.is.an.unofficial.fan.made.project.not.affiliated")}</p>
    </>
  );
}
