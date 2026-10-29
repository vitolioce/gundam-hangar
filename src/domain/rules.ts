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
  const selected = build.entries
    .map((entry) => catalog.find((card) => card.id === entry.cardId))
    .filter((card): card is Card => Boolean(card));
  if (selected.some((card) => card.source.kind === "community-wiki"))
    issues.push({
      severity: "warning",
      message:
        "Questa build usa trascrizioni della wiki della community, non ancora confrontate con le carte ufficiali.",
    });
  for (const card of selected) {
    if (card.isDemo)
      issues.push({
        severity: "warning",
        message: `${card.name}: variante classificata Demo nella wiki; verificarne l'applicabilità al proprio scenario.`,
      });
    if (card.dataWarnings?.length)
      issues.push({
        severity: "warning",
        message: `${card.name}: dati incompleti o discordanti nella fonte. Consulta gli avvisi nei dettagli.`,
      });
  }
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
