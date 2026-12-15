import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { Blocks, Command } from "lucide-react";
import type { Build, Card } from "../domain/schemas";
import { gamePhases, linkedSquad } from "../domain/rules";
import { buildStatus, buildStateLabels } from "../domain/build-status";
import { displayCardImage } from "../domain/card-artwork";

export function buildProgress(build: Build, cards: Card[], builds: Build[]) {
  const squad = build.kind === "squad" ? build : linkedSquad(build, builds);
  const { selected, target, state } = buildStatus(build, cards, builds);
  const status = !squad ? "Link required" : buildStateLabels[state];
  return { selected, target, status, tone: state, phases: gamePhases(squad), squad };
}
export function BuildProgress({ build, cards, builds }: { build: Build; cards: Card[]; builds: Build[] }) {
  useLocale();
  const progress = buildProgress(build, cards, builds);
  return <div className="workspace-build-progress">
    <span className={`workspace-status workspace-status-${progress.tone}`}>{localize(progress.status)}</span>
    <span>{progress.selected}/{progress.target} {localize(build.kind === "squad" ? "units" : "tactics")}</span>
    {build.kind === "deck" && <span>{progress.phases} {t("builder.phases")}</span>}
  </div>;
}
export function BuildPreview({ build, cards, builds }: { build: Build; cards: Card[]; builds: Build[] }) {
  useLocale();
  const squad = build.kind === "squad" ? build : linkedSquad(build, builds);
  const entries = squad?.entries.flatMap(entry => Array.from({ length: Math.min(entry.quantity, 5) }, () => entry.cardId)).slice(0, 5) ?? [];
  const Icon = build.kind === "squad" ? Blocks : Command;
  return <div className="workspace-miniatures" aria-label={localize(squad ? t("buildpreview.units.in.p0", { p0: squad.name }) : "Squad link required")}>
    {entries.length ? entries.map((id, index) => {
      const card = cards.find(item => item.id === id);
      const image = card && displayCardImage(card);
      return <div className="workspace-miniature" key={`${id}-${index}`}>
        {image ? <img src={image.src} alt={card!.name} loading="lazy" width={image.width} height={image.height} /> : <span title={(card?.name ?? id)}><Blocks size={23} /><span className="sr-only">{(card?.name ?? id)}</span></span>}
      </div>;
    }) : <span className="workspace-preview-empty"><Icon size={25} /><span>{localize(squad ? "Add your first unit" : "Choose a squad")}</span></span>}
  </div>;
}
