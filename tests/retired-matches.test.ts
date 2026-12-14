import { expect, it } from "vitest";
import { clearRetiredMatches } from "../src/lib/retired-matches";

it("removes both match formats and preserves builds and preferences", () => {
  const values = new Map([
    ["hangar.match.v1", "legacy"], ["hangar.match-history.v1", "history"],
    ["hangar.archive.v1", "squads and decks"], ["hangar.locale.v1", "it"],
  ]);
  const storage = { removeItem: (key: string) => { values.delete(key); } };
  clearRetiredMatches(storage);
  clearRetiredMatches(storage);
  expect([...values]).toEqual([["hangar.archive.v1", "squads and decks"], ["hangar.locale.v1", "it"]]);
});
