import { localizeNotice } from "../i18n/legacy";
import { t, label as localize, renderMessage, type Message } from "../i18n";
import { useLocale } from "../i18n/react";
import { useState } from "react";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import type { Build, Card } from "../domain/schemas";
import { verifiedSynergyCatalog } from "../domain/intelligence/synergies";
import {
  analyzeSquadWeakness, loadWeaknessProfiles, type WeaknessGroup, type WeaknessObservation,
} from "../domain/intelligence/squad-weakness";
import { Button, SectionHeading } from "./ui";
import "../styles/squad-weakness.css";

const groups: Record<WeaknessGroup, string> = {
  offense: "Offense", defense: "Defense", mobility: "Mobility & Control", dependencies: "Tactical Dependencies",
};

export default function SquadWeaknessDetector({ cards, builds, preferredSquadId, preferredDeckId }: {
  cards: Card[]; builds: Build[]; preferredSquadId?: string; preferredDeckId?: string;
}) {
  useLocale();
  const { href } = useWorkspacePresentation();
  const [squadId, setSquadId] = useState(preferredSquadId);
  const [deckId, setDeckId] = useState(preferredDeckId ?? "");
  const squads = builds.filter(build => build.kind === "squad");
  const squad = squads.find(item => item.id === squadId) ?? squads[0];
  const decks = builds.filter(build => build.kind === "deck" && build.squadId === squad?.id);
  const deck = decks.find(item => item.id === deckId);

  return <section className="weakness-tool">
    <SectionHeading eyebrow={t("analysisheading.analysis.tools")} title={t("sidebar.squad.weakness.detector")} />
    <p className="page-intro">{t("squadweaknessdetector.see.where.your.squad.might.rely.on.a.specific")}</p>
    {squad ? <>
      <div className="weakness-panel weakness-controls">
        <label>{t("squadweaknessdetector.saved.squad")}<select value={squad.id} onChange={event => { setSquadId(event.target.value); setDeckId(""); }}>
            {squads.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>{t("squadweaknessdetector.linked.tactics.deck")}<select value={deck?.id ?? ""} onChange={event => setDeckId(event.target.value)}>
            <option value="">{t("squadweaknessdetector.unit.effects.only")}</option>
            {decks.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <Review key={JSON.stringify([squad, deck])} squad={squad} deck={deck} cards={cards} builds={builds} />
    </> : <div className="weakness-panel">
      <p>{t("squadweaknessdetector.save.a.squad.before.running.an.analysis")}</p>
      <a href={href("squad")} className="button button-secondary">{t("squadweaknessdetector.open.squad.tactics.builder")}</a>
    </div>}
  </section>;
}

type Report = Awaited<ReturnType<typeof analyzeSquadWeakness>>;

function Review({ squad, deck, cards, builds }: { squad: Build; deck?: Build; cards: Card[]; builds: Build[] }) {
  const locale = useLocale();
  const [run, setRun] = useState<{ catalog: Card[]; report?: Report; error?: string }>();
  const current = run?.catalog === cards ? run : undefined;
  const report = current?.report;
  const loading = Boolean(current && !report && !current.error);

  async function analyze() {
    setRun({ catalog: cards });
    try {
      const verified = await verifiedSynergyCatalog(cards);
      const profiles = await loadWeaknessProfiles(verified);
      const report = await analyzeSquadWeakness({ squad, deck, catalog: cards, builds, verified, profiles });
      setRun(previous => previous?.catalog === cards ? { catalog: cards, report } : previous);
    } catch {
      const error = globalThis.crypto?.subtle ? "The squad analysis could not be completed. Try again."
        : "Card verification requires HTTPS or localhost.";
      setRun(previous => previous?.catalog === cards ? { catalog: cards, error } : previous);
    }
  }

  const priorities = report?.observations.filter(item => item.attention) ?? [];
  return <>
    <Button type="button" disabled={loading} onClick={analyze}>{localize(loading ? "Analyzing…" : "Analyze squad")}</Button>
    {loading && <p className="weakness-note" role="status">{t("squadweaknessdetector.checking.card.revisions.and.evaluating.the.selection")}</p>}
    {current?.error && <p role="alert">{localizeNotice(current.error)}</p>}
    {report && <div className="weakness-results">
      <div className="weakness-panel weakness-summary">
        <p role="status">{report.known}/{report.total} {t("squadweaknessdetector.selected.unit.copies.verified")} {report.required} {t("squadweaknessdetector.required")}{report.deckCoverage && <> · {report.deckCoverage.known}/{report.deckCoverage.total} {t("squadweaknessdetector.selected.tactics.verified")}</>}</p>
        {report.total !== report.required && <p>{t("squadweaknessdetector.squad.size.differs.from.its.configured.size.results.describe")}</p>}
        {!report.squadLegal && report.total === report.required && <p>{t("squadweaknessdetector.the.squad.has.composition.issues.review.it.in.the")}</p>}
        {report.deckCoverage && !report.deckCoverage.legal && <p>{t("squadweaknessdetector.the.selected.deck.has.composition.issues.treat.its.options")}</p>}
        {report.skipped.length > 0 && <p className="weakness-note">{t("squadweaknessdetector.cards.without.verified.data")} {localize(report.skipped.join(", "))}.</p>}
        <p className="weakness-note">{t("squadweaknessdetector.verified.describes.the.evidence.conditions.such.as.terrain.current")}</p>
        <h2>{t("squadweaknessdetector.needs.attention")}</h2>
        {priorities.length ? <ul>{priorities.map(item => <li key={item.id}>
          <a href={`#weakness-${item.id}`}>{renderMessage(locale, report.messages[item.title] ?? item.title)}</a>
        </li>)}</ul> : <p>{t("squadweaknessdetector.no.priority.observations.supported.by.the.current.data.unmodeled")}</p>}
      </div>
      <div className="weakness-groups">
        {(Object.keys(groups) as WeaknessGroup[]).map(group => {
          const observations = report.observations.filter(item => item.group === group);
          return <section key={group} className="weakness-group">
            <h2>{localize(groups[group])}</h2>
            {observations.length ? observations.map(item => <Observation item={item} messages={report.messages} key={item.id} />)
              : <p className="weakness-note">{t("squadweaknessdetector.no.observation.supported.for.this.selection")}</p>}
          </section>;
        })}
      </div>
    </div>}
  </>;
}

function Observation({ item, messages }: { item: WeaknessObservation; messages: Record<string, Message> }) {
  const locale = useLocale();
  const explain = (value: string) => renderMessage(locale, messages[value] ?? value);
  return <article className="weakness-panel weakness-observation" id={`weakness-${item.id}`}>
    <h3>{explain(item.title)}</h3>
    <p className="weakness-confidence" data-confidence={item.confidence}>{localize(item.confidence)}</p>
    <p><strong>{t("squadweaknessdetector.why.it.matters")}</strong> {explain(item.impact)}</p>
    <details>
      <summary>{t("squadweaknessdetector.evidence.options.and.limitations")}</summary>
      <div className="weakness-details">
        <h4>{t("squadweaknessdetector.evidence")}</h4>
        <ul>{item.evidence.map((line, index) => <li key={index}>{explain(line)}</li>)}</ul>
        {item.actions.length > 0 && <>
          <h4>{t("squadweaknessdetector.what.you.can.do")}</h4>
          <ul>{item.actions.map(action => <li key={action}>{explain(action)}</li>)}</ul>
        </>}
        <h4>{t("squadweaknessdetector.limitations")}</h4>
        <p>{explain(item.limitations)}</p>
      </div>
    </details>
  </article>;
}
