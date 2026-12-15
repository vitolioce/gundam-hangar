import artworkData from "../data/display-card-art.json";
import type { Card, CardImage } from "./schemas";

type DisplayAsset = Pick<CardImage, "src" | "width" | "height">;
const artwork: Readonly<Record<string, { front: DisplayAsset; back?: DisplayAsset }>> = artworkData;

// Display assets are separate from the rule evidence with pinned checksums.
export function displayCardImage(card: Card, side: "front" | "back" = "front"): CardImage | undefined {
  const original = card.images?.[0];
  const code = card.code;
  const asset = original && original.category !== "user-provided" && code &&
    original.src === "/images/bandai/" + code.toLowerCase() + ".webp" ? artwork[code]?.[side] : undefined;
  if (!asset || !original) return side === "front" ? original : undefined;
  return { ...original, ...asset, rotation: 0 };
}
