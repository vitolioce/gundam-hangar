import { localizeNotice } from "../i18n/legacy";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { CheckCircle2, CircleDashed, CircleHelp, TriangleAlert } from "lucide-react";
import { buildStateLabels, type BuildState, type buildStatus } from "../domain/build-status";
import "../styles/status-hierarchy.css";

type Status = ReturnType<typeof buildStatus>;
const icons = { ready: CheckCircle2, draft: CircleDashed, review: TriangleAlert };

export function BuildStatusBadge({ state }: { state: BuildState }) {
  useLocale();
  const Icon = icons[state];
  return <span className={`build-status-badge build-status-${state}`}><Icon size={13} aria-hidden="true" />{localize(buildStateLabels[state])}</span>;
}

export default function BuildValidation({ status, onEditUnits, onGuide }: {
  status: Status;
  onEditUnits: () => void;
  onGuide: () => void;
}) {
  useLocale();
  const Icon = icons[status.state];
  return <section className={`validation build-validation build-validation-${status.state}`} aria-label={t("buildvalidation.composition.status")}>
    <div className="build-validation-heading"><Icon size={18} aria-hidden="true" /><strong>{localize(buildStateLabels[status.state])}</strong></div>
    {status.state === "ready" ? <p>{t("buildvalidation.core.composition.checks.passed")}</p> : <p className="build-validation-intro">
      {localize(status.state === "draft" ? "Keep building. You can save this draft at any size." : "Correct these selections before play. Your draft is preserved.")}
    </p>}
    {!!status.corrections.length && <ul className="build-validation-corrections">{status.corrections.map((issue, index) => <li key={index}>{localizeNotice(issue.message)}</li>)}</ul>}
    {!!status.draftIssues.length && <ul className="build-validation-draft">{status.draftIssues.filter(issue => issue.code !== "empty-build").map((issue, index) => <li key={index}>{localizeNotice(issue.message)}</li>)}</ul>}
    {status.needsUnits && <button type="button" className="build-validation-action" onClick={onEditUnits}>{localize(status.missingSquad ? "Choose squad" : "Edit units")} <span aria-hidden="true">→</span></button>}
    {!!status.notes.length && <details className="build-data-notes"><summary><CircleHelp size={15} aria-hidden="true" />{t("buildvalidation.data.table.notes")} <span>{status.notes.length}</span></summary>
      {status.notes.map((issue, index) => <p key={index}>{localizeNotice(issue.message)}</p>)}
    </details>}
    <p className="build-validation-footnote">{t("buildvalidation.composition.checks.cover.card.counts.copies.and.eligibility.check")}</p>
    <button type="button" className="text-link" onClick={onGuide}>{t("buildvalidation.composition.rules.sources")}</button>
  </section>;
}
