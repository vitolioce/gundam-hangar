import type { Build, Card } from "./schemas";
import { cardMatchesBuild } from "./builds";

export interface ValidationIssue {
  severity: "warning" | "error";
  message: string;
}
// La validazione tecnica è distinta dalla legalità ufficiale. Nessun limite TCG.
export function validateBuild(
  build: Build,
  catalog: Card[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [
    {
      severity: "warning",
      message:
        "Legality unverified: official composition rules have not been integrated yet.",
    },
  ];
  if (!build.entries.length)
    issues.push({
      severity: "warning",
      message:
        "This build is empty. Add cards from the catalog when available.",
    });
  const selected = build.entries
    .map((entry) => catalog.find((card) => card.id === entry.cardId))
    .filter((card): card is Card => Boolean(card));
  if (selected.some((card) => card.source.kind === "community-wiki"))
    issues.push({
      severity: "warning",
      message:
        "This build uses community wiki transcriptions that have not been checked against the official cards.",
    });
  for (const card of selected) {
    if (card.isDemo)
      issues.push({
        severity: "warning",
        message: `${card.name}: classified as a Demo variant by the wiki; check whether it applies to your scenario.`,
      });
    if (card.dataWarnings?.length)
      issues.push({
        severity: "warning",
        message: `${card.name}: incomplete or conflicting source data. Read the warnings in the card details.`,
      });
  }
  for (const entry of build.entries) {
    const card = catalog.find((candidate) => candidate.id === entry.cardId);
    if (!card)
      issues.push({
        severity: "warning",
        message: `Card missing from the local catalog: ${entry.cardId}. Reference preserved.`,
      });
    else if (!cardMatchesBuild(card, build.kind))
      issues.push({
        severity: "error",
        message: `${card.name}: card type incompatible with this builder.`,
      });
  }
  return issues;
}
