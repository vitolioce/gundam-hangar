import { totalCards } from "./builds";
import { linkedSquad, requiredDeckSize, requiredSquadSize, validateBuild, type ValidationIssue } from "./rules";
import type { Build, Card } from "./schemas";

export type BuildState = "draft" | "ready" | "review";
const draftCodes = new Set<ValidationIssue["code"]>(["composition-size", "empty-build", "linked-squad-size"]);

export function buildStatus(build: Build, cards: Card[], builds: Build[] = []) {
  const issues = validateBuild(build, cards, builds);
  const corrections = issues.filter(issue => issue.severity === "error" && !draftCodes.has(issue.code));
  const draftIssues = issues.filter(issue => issue.severity === "error" && draftCodes.has(issue.code));
  const notes = issues.filter(issue => issue.severity === "warning");
  const squad = build.kind === "squad" ? build : linkedSquad(build, builds);
  const target = build.kind === "squad" ? requiredSquadSize(build) : requiredDeckSize(squad);
  const selected = totalCards(build);
  const state: BuildState = corrections.length ? "review" : draftIssues.length ? "draft" : "ready";
  return { state, issues, corrections, draftIssues, notes, selected, target,
    missingSquad: build.kind === "deck" && !squad,
    needsUnits: build.kind === "deck" && issues.some(issue => issue.code === "missing-squad" || issue.code === "linked-squad-size" || issue.code === "linked-squad-invalid") };
}

export const buildStateLabels: Record<BuildState, string> = {
  draft: "Draft",
  ready: "Composition ready",
  review: "Needs correction",
};
