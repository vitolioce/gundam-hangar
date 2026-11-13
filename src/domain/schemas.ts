import { z } from "zod";

export const GAME = "gundam-assemble" as const;
const dx01ImagePath = /^\/images\/bandai\/dx01-(?:u\d{2}a?|t\d{2}|a\d{2})\.webp$/;
export const sourceSchema = z
  .object({
    title: z.string().min(1),
    url: z.union([z.url().refine(url => url.startsWith("https://")), z.string().regex(dx01ImagePath)]),
    checkedAt: z.iso.date(),
    kind: z.enum(["official", "community-wiki", "personal"]).optional(),
    verifiedAgainstOfficial: z.boolean().optional(),
    attribution: z.string().optional(),
    historyUrl: z.url().optional(),
    license: z.object({ name: z.string(), url: z.url() }).strict().optional(),
  })
  .strict().refine(source => !dx01ImagePath.test(source.url) ||
    (source.kind === "official" && source.verifiedAgainstOfficial === true), {
    path: ["url"], message: "Local scan links require an official card source.",
  });

export const cardImageSchema = z.object({
  id: z.string().min(1),
  src: z.string().max(3_000_000),
  alt: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sourceUrl: z.union([z.url().refine(url => url.startsWith("https://")), z.string().regex(dx01ImagePath)]),
  category: z.enum(["user-provided", "official-bandai", "local-card-scan"]),
  caption: z.string().min(1),
  rotation: z.union([z.literal(0), z.literal(-90)]),
}).strict().superRefine((image, ctx) => {
  const valid = image.category === "user-provided"
    ? image.sourceUrl.startsWith("https://") && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.src)
    : image.category === "local-card-scan"
      ? dx01ImagePath.test(image.src) && image.sourceUrl === image.src && image.rotation === 0
      : /^\/images\/bandai\/(?:st|pa|ex)\d{2}-[ut]\d{2}\.webp$/.test(image.src) &&
        image.sourceUrl.startsWith("https://global.bandai-hobby.net/en-us/site/gundam-assemble/images/");
  if (!valid) ctx.addIssue({code:"custom", path:["src"], message:"Expected an embedded personal image or a local Bandai file with an official source."});
});

const commonCard = {
  id: z.string().min(1).max(160),
  name: z.string().min(1).max(200),
  code: z.string().nullable(),
  series: z.string().nullable(),
  faction: z.string().nullable(),
  set: z.string().nullable(),
  traits: z.array(z.string()),
  text: z.string().nullable(),
  source: sourceSchema,
  images: z.array(cardImageSchema).optional(),
  locallyEdited: z.boolean().optional(),
  isDemo: z.boolean().optional(),
  metadata: z.record(z.string(), z.string().nullable()).optional(),
  dataWarnings: z.array(z.string()).optional(),
  sections: z
    .array(
      z
        .object({
          category: z.enum(["attack", "ability"]),
          name: z.string().min(1),
          text: z.string().nullable(),
        })
        .strict(),
    )
    .optional(),
};

export const unitCardSchema = z
  .object({
    ...commonCard,
    kind: z.literal("unit"),
    stats: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
  })
  .strict();
export const tacticsCardSchema = z
  .object({
    ...commonCard,
    kind: z.literal("tactics"),
    timing: z.string().nullable(),
  })
  .strict();
export const cardSchema = z.discriminatedUnion("kind", [
  unitCardSchema,
  tacticsCardSchema,
]);
export const catalogSchema = z
  .object({
    schemaVersion: z.literal(1),
    game: z.literal(GAME),
    cards: z.array(cardSchema),
  })
  .strict()
  .superRefine((value, ctx) => {
    const ids = new Set<string>();
    value.cards.forEach((card, index) => {
      if (ids.has(card.id))
        ctx.addIssue({
          code: "custom",
          message: "Duplicate card ID.",
          path: ["cards", index, "id"],
        });
      ids.add(card.id);
    });
  });

export const buildSchema = z
  .object({
    id: z.string().min(1).max(160),
    kind: z.enum(["squad", "deck"]),
    name: z.string().trim().min(1).max(100),
    notes: z.string().max(10000),
    // Optional fields keep existing v1 archives readable.
    squadId: z.string().min(1).max(160).optional(),
    squadSize: z.union([z.literal(3), z.literal(5)]).optional(),
    phases: z.number().int().min(2).max(9999).optional(),
    scenario: z.object({
      name: z.string().max(200),
      unitCount: z.number().int().min(1).max(9999).optional(),
      phases: z.number().int().min(2).max(9999),
    }).strict().optional(),
    entries: z
      .array(
        z
          .object({
            cardId: z.string().min(1).max(160),
            // Limite tecnico del formato, NON limite di composizione del gioco.
            quantity: z.number().int().min(1).max(9999),
          })
          .strict(),
      )
      .max(1000),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if ((value.kind === "squad" && value.squadId) || (value.kind === "deck" && (value.scenario || value.squadSize || value.phases)))
      ctx.addIssue({ code: "custom", message: "Squad size and setup belong to squads; squad links belong to decks." });
    const ids = value.entries.map((entry) => entry.cardId);
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({
        code: "custom",
        message: "Duplicate card references: use quantity.",
      });
  });
export const archiveSchema = z
  .object({
    schemaVersion: z.literal(1),
    game: z.literal(GAME),
    builds: z.array(buildSchema).max(500),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      new Set(value.builds.map((build) => build.id)).size !==
      value.builds.length
    )
      ctx.addIssue({ code: "custom", message: "Duplicate build IDs." });
  });

export type Card = z.infer<typeof cardSchema>;
export type CardImage = z.infer<typeof cardImageSchema>;
export type UnitCard = z.infer<typeof unitCardSchema>;
export type TacticsCard = z.infer<typeof tacticsCardSchema>;
export type Build = z.infer<typeof buildSchema>;
export type BuildKind = Build["kind"];
export type Archive = z.infer<typeof archiveSchema>;
