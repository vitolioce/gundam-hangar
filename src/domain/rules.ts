import { t } from "../i18n";
import type { Build, Card } from "./schemas";
import { cardMatchesBuild, totalCards } from "./builds";
import { cardFilterAffiliations, isGenericTactic, signatureTitle } from "./card-affiliations";
import { splitFactions } from "./factions";
export { signatureTitle } from "./card-affiliations";

export interface ValidationIssue {
  severity: "warning" | "error";
  message: string;
  code?: "gameplay-data" | "composition-size" | "empty-build" | "linked-squad-size" | "setup-unit" |
    "linked-squad-invalid" | "missing-squad" | "missing-card" | "wrong-type" | "duplicate" | "eligibility";
}
const key = (value: string) =>
  value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export const cardIdentity = (card: Card) => key(card.code || card.id);
export const isMassProduced = (card: Card) =>
  card.kind === "unit" &&
  card.traits.some((trait) => key(trait) === "mass produced");
export const OPERATION_STAR_ONE = "Operation Star One";

function unitSelectionIssue(card: Card): string | undefined {
  if (card.kind !== "unit") return;
  if (card.traits.some(trait => key(trait) === "reinforcement"))
    return "Reinforcements enter through card effects.";
  if (card.metadata?.["Unit Variant"] === "Transformed form")
    return "This form enters through a transformation effect.";
  if (card.traits.some(trait => key(trait) === "carrier"))
    return "Carrier selection requires the scenario's Carrier setup, which the Builder does not model.";
}
export function unitTactics(unit: Card, catalog: Card[]) {
  if (unit.kind !== "unit") return { exclusive: [], shared: [], factionSignatures: [] };
  const title = signatureTitle(unit);
  const factions = splitFactions(unit.faction).map(key);
  const sameFaction = (card: Card) => cardFilterAffiliations(card, catalog).some(
    affiliation => affiliation.kind === "faction" && factions.includes(key(affiliation.name)),
  );
  const exclusive = catalog.filter(
    (card) =>
      card.kind === "tactics" &&
      title &&
      signatureTitle(card) &&
      key(signatureTitle(card)!) === key(title),
  );
  const shared = catalog.filter(
    (card) =>
      card.kind === "tactics" &&
      !signatureTitle(card) &&
      (sameFaction(card) || card.traits.some((required) =>
        unit.traits.some((trait) => key(trait) === key(required)),
      )),
  );
  const factionSignatures = catalog.filter(card =>
    card.kind === "tactics" && signatureTitle(card) &&
    !exclusive.some(item => item.id === card.id) && sameFaction(card),
  );
  return { exclusive, shared, factionSignatures };
}
export function canCreateDeck(
  squad: Build | undefined,
  catalog: Card[],
): boolean {
  return Boolean(
    squad?.kind === "squad" &&
    squad.entries.some(
      (entry) =>
        entry.quantity > 0 &&
        catalog.some(
          (card) => card.id === entry.cardId && card.kind === "unit" && !unitSelectionIssue(card),
        ),
    ),
  );
}
export function linkedSquad(deck: Build, builds: Build[]): Build | undefined {
  return builds.find(
    (build) => build.kind === "squad" && build.id === deck.squadId,
  );
}
export function gamePhases(squad?: Build): number {
  return squad?.phases ?? squad?.scenario?.phases ?? 2;
}
export function tacticsCountForPhases(phases = 2): number {
  return 9 + Math.max(0, phases - 2) * 3;
}
export function requiredDeckSize(squad?: Build): number {
  return tacticsCountForPhases(gamePhases(squad));
}
export function requiredSquadSize(squad?: Build): 3 | 5 {
  if (squad?.squadSize) return squad.squadSize;
  // Read older archives without changing or discarding their selections.
  const previousSize = squad?.scenario?.unitCount;
  if (previousSize === 3 || previousSize === 5) return previousSize;
  return squad && totalCards(squad) > 3 ? 5 : 3;
}
function squadUnits(squad: Pick<Build, "entries">, catalog: Card[]) {
  return squad.entries.flatMap((entry) => {
    const card = catalog.find((card) => card.id === entry.cardId);
    return card?.kind === "unit" && !unitSelectionIssue(card) ? [card] : [];
  });
}
export function tacticsEligibility(
  card: Card,
  squad: Pick<Build, "entries" | "scenario"> | undefined,
  catalog: Card[],
): { allowed: boolean; reason: string } {
  if (!squad)
    return {
      allowed: false,
      reason: "Link a squad to check tactics eligibility.",
    };
  const scenario = card.metadata?.Scenario?.trim();
  if (scenario && key(squad.scenario?.name ?? "") !== key(scenario))
    return { allowed: false, reason: t("rules.requires.the.p0.scenario", { p0: scenario }) };
  const units = squadUnits(squad, catalog);
  const signature = signatureTitle(card);
  if (
    signature &&
    !units.some(
      (unit) =>
        signatureTitle(unit) && key(signatureTitle(unit)!) === key(signature),
    )
  )
    return {
      allowed: false,
      reason: t("rules.requires.a.unit.with.the.signature.title.p0", { p0: signature }),
    };
  const traits = card.traits.filter(
    (trait) => !signature || key(trait) !== key(signature),
  );
  if (
    traits.length &&
    !units.some((unit) =>
      unit.traits.some((trait) =>
        traits.some((required) => key(required) === key(trait)),
      ),
    )
  )
    return {
      allowed: false,
      reason: t("rules.requires.a.squad.unit.with.a.matching.trait.p0", { p0: traits.join(" / ") }),
    };
  return {
    allowed: true,
    reason: signature
      ? t("rules.signature.p0.only.the.matching.allied.unit.can.use", { p0: signature })
      : traits.length
        ? t("rules.unlocked.by.squad.trait.p0.check.effect.text.for", { p0: traits.join(" / ") })
        : "Unrestricted tactics card. Check effect text for targeting.",
  };
}
export type TacticsGroup = "signature" | "faction" | "generic" | "unavailable";

export function builderTacticsGroup(card: Card, squad: Build | undefined, catalog: Card[]): TacticsGroup {
  if (!tacticsEligibility(card, squad, catalog).allowed) return "unavailable";
  if (signatureTitle(card)) return "signature";
  // Printed white tags are recorded as requirements in traits (including non-faction traits).
  return isGenericTactic(card) && !card.traits.length ? "generic" : "faction";
}

export function additionIssue(
  build: Build,
  card: Card,
  catalog: Card[],
  builds: Build[] = [],
): string | undefined {
  if (!cardMatchesBuild(card, build.kind))
    return "Card type incompatible with this builder.";
  const setupIssue = unitSelectionIssue(card);
  if (setupIssue) return setupIssue;
  const copies = build.entries.reduce((sum, entry) => {
    const selected = catalog.find((item) => item.id === entry.cardId);
    return (
      sum +
      (selected && cardIdentity(selected) === cardIdentity(card) ? entry.quantity : 0)
    );
  }, 0);
  if (copies && (build.kind === "deck" || !isMassProduced(card)))
    return build.kind === "deck"
      ? "Only one copy of each tactics card is allowed."
      : "Only Mass Produced units can have multiple copies of the same card number.";
  if (build.kind === "squad") {
    if (totalCards(build) >= requiredSquadSize(build))
      return t("rules.the.squad.has.reached.its.p0.unit.limit", { p0: requiredSquadSize(build) });
  } else {
    const squad = linkedSquad(build, builds);
    const eligibility = tacticsEligibility(card, squad, catalog);
    if (!eligibility.allowed) return eligibility.reason;
    // Drafts may exceed the target size while the player compares options.
    // validateBuild still checks the final deck size before play.
  }
  return undefined;
}
// Core Rulebook v1.0 (2026-09-14), pp. 7–8 and 39–41.
// Composition checks do not simulate targeting or scenario-specific rules.
export function validateBuild(
  build: Build,
  catalog: Card[],
  builds: Build[] = [],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (message: string, code?: ValidationIssue["code"]) =>
    issues.push({ severity: "error", message, code });
  const warning = (message: string, code?: ValidationIssue["code"]) =>
    issues.push({ severity: "warning", message, code });
  const counts = new Map<string, number>();
  let incomplete = false;
  for (const entry of build.entries) {
    const card = catalog.find((candidate) => candidate.id === entry.cardId);
    if (!card) {
      error(
        t("rules.card.missing.from.the.local.catalog.p0.reference.preserved", { p0: entry.cardId }),
        "missing-card",
      );
      continue;
    }
    if (!cardMatchesBuild(card, build.kind)) {
      error(t("rules.p0.card.type.incompatible.with.this.builder", { p0: card.name }), "wrong-type");
      continue;
    }
    const setupIssue = unitSelectionIssue(card);
    if (setupIssue) {
      error(`${card.name}: ${setupIssue}`, "setup-unit");
      continue;
    }
    const count = (counts.get(cardIdentity(card)) ?? 0) + entry.quantity;
    counts.set(cardIdentity(card), count);
    if (count > 1 && (build.kind === "deck" || !isMassProduced(card)))
      error(
        `${card.name}: ${build.kind === "deck" ? "only one copy of each tactics card is allowed" : "duplicate unit card numbers require Mass Produced"}.`,
        "duplicate",
      );
    if (build.kind === "squad" && count > 1 && isMassProduced(card))
      warning(
        t("rules.p0.distinguish.each.miniature.card.and.timeline.token.p", { p0: card.name }),
      );
    if (!card.code)
      warning(
        t("rules.p0.card.number.unavailable.duplicate.checking.uses.its.local", { p0: card.name }),
      );
    if (card.source.kind !== "official" || card.locallyEdited || card.isDemo)
      warning(
        t("rules.p0.custom.edited.or.unverified.data.confirm.traits.and", { p0: card.name }),
      );
    incomplete ||= Boolean(card.dataWarnings?.length);
    if (build.kind === "deck") {
      const eligibility = tacticsEligibility(
        card,
        linkedSquad(build, builds),
        catalog,
      );
      if (!eligibility.allowed) error(`${card.name}: ${eligibility.reason}`, "eligibility");
    }
  }
  if (build.kind === "squad") {
    if (totalCards(build) !== requiredSquadSize(build))
      error(
        t("rules.squad.requires.p0.units.selected.p1", { p0: requiredSquadSize(build), p1: totalCards(build) }),
        "composition-size",
      );
    if (!build.entries.length) error("The squad is empty.", "empty-build");
  } else {
    const squad = linkedSquad(build, builds);
    const targetSize = requiredDeckSize(squad);
    if (!squad)
      error(
        build.squadId
          ? "The linked squad is missing. Link another squad to check this deck."
          : "Link this deck to a squad before choosing tactics.",
        "missing-squad",
      );
    else {
      const squadIssues = validateBuild(squad, catalog);
      if (squadIssues.some((issue) => issue.severity === "error"))
        error(
          totalCards(squad) !== requiredSquadSize(squad)
            ? t("rules.the.linked.squad.requires.p0.units.selected.p1.complete", { p0: requiredSquadSize(squad), p1: totalCards(squad) })
            : "The linked squad has composition errors. Open Units to resolve them.",
          squadIssues.some(issue => issue.severity === "error" && issue.code !== "composition-size" && issue.code !== "empty-build")
            ? "linked-squad-invalid" : "linked-squad-size",
        );
      if (
        squadIssues.some(
          (issue) =>
            issue.severity === "warning" &&
            issue.code !== "gameplay-data",
        )
      )
        warning(
          "The linked squad has source or setup warnings. Review its units before play.",
        );
    }
    if (totalCards(build) !== targetSize)
      error(
        t("rules.deck.requires.exactly.p0.tactics.cards.for.p1.game", { p0: targetSize, p1: gamePhases(squad), p2: totalCards(build) }),
        "composition-size",
      );
  }
  if (incomplete)
    warning(
      "Some gameplay values are available only in the official card images. Check card details before play.",
      "gameplay-data",
    );
  return issues;
}
