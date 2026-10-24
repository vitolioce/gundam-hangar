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
        "Legalità non verificata: regole di composizione ufficiali non ancora integrate.",
    },
  ];
  if (!build.entries.length)
    issues.push({
      severity: "warning",
      message:
        "La build è vuota. Aggiungi carte dal catalogo quando disponibili.",
    });
  for (const entry of build.entries) {
    const card = catalog.find((candidate) => candidate.id === entry.cardId);
    if (!card)
      issues.push({
        severity: "warning",
        message: `Carta non presente nel catalogo locale: ${entry.cardId}. Riferimento conservato.`,
      });
    else if (!cardMatchesBuild(card, build.kind))
      issues.push({
        severity: "error",
        message: `${card.name}: tipo di carta incompatibile con questo builder.`,
      });
  }
  return issues;
}
