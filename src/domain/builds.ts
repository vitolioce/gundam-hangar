import {
  archiveSchema,
  type Archive,
  type Build,
  type BuildKind,
  type Card,
  GAME,
} from "./schemas";

export const MAX_ARCHIVE_BYTES = 2_000_000;

export function createBuild(kind: BuildKind): Build {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    kind,
    ...(kind === "squad" ? { squadSize: 3 as const, phases: 2 } : {}),
    name: kind === "squad" ? "New squad" : "New tactics deck",
    notes: "",
    entries: [],
    createdAt: now,
    updatedAt: now,
  };
}
export function setQuantity(
  build: Build,
  cardId: string,
  quantity: number,
): Build {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 9999)
    throw new Error("Quantity outside the supported range (0–9999).");
  const entries = build.entries.filter((entry) => entry.cardId !== cardId);
  if (quantity > 0) {
    const previous = build.entries.findIndex(
      (entry) => entry.cardId === cardId,
    );
    entries.splice(previous < 0 ? entries.length : previous, 0, {
      cardId,
      quantity,
    });
  }
  return { ...build, entries, updatedAt: new Date().toISOString() };
}
export function totalCards(build: Build): number {
  return build.entries.reduce((sum, entry) => sum + entry.quantity, 0);
}
export function makeArchive(builds: Build[]): Archive {
  return archiveSchema.parse({ schemaVersion: 1, game: GAME, builds });
}
export function parseArchive(json: string): Archive {
  if (new TextEncoder().encode(json).length > MAX_ARCHIVE_BYTES)
    throw new Error("File too large: maximum 2 MB.");
  try {
    return archiveSchema.parse(JSON.parse(json));
  } catch {
    throw new Error(
      "Invalid HANGAR JSON. Check the version, game, and build structure.",
    );
  }
}
export function serializeArchive(builds: Build[]): string {
  const json = JSON.stringify(makeArchive(builds), null, 2);
  if (new TextEncoder().encode(json).length > MAX_ARCHIVE_BYTES)
    throw new Error(
      "Archive too large: maximum 2 MB, including JSON formatting.",
    );
  return json;
}
// Gli ID vengono rigenerati: un import non sovrascrive mai build esistenti.
export function mergeArchive(existing: Build[], incoming: Archive): Build[] {
  if (existing.length + incoming.builds.length > 500)
    throw new Error("Archive full: maximum 500 local builds.");
  const ids = new Map(
    incoming.builds.map((build) => [build.id, crypto.randomUUID()]),
  );
  return [
    ...incoming.builds.map((build) => ({
      ...build,
      id: ids.get(build.id)!,
      ...(build.kind === "deck"
        ? {
            squadId: incoming.builds.some(
              (item) => item.id === build.squadId && item.kind === "squad",
            )
              ? ids.get(build.squadId!)
              : undefined,
          }
        : {}),
    })),
    ...existing,
  ];
}
// Export/duplicate the linked group so the deck remains meaningful on another device.
export function linkedBuilds(build: Build, builds: Build[]): Build[] {
  const squad =
    build.kind === "squad"
      ? build
      : builds.find(
          (item) => item.id === build.squadId && item.kind === "squad",
        );
  if (!squad) return [build];
  return build.kind === "deck"
    ? [build, squad]
    : [
        squad,
        ...builds.filter(
          (item) => item.kind === "deck" && item.squadId === squad.id,
        ),
      ];
}
export function cardMatchesBuild(card: Card, kind: BuildKind): boolean {
  return card.kind === (kind === "squad" ? "unit" : "tactics");
}
