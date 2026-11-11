import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import {
  actingSide,
  applyMatchAction as act,
  canEndPhase,
  closeMatch,
  createMatch,
  currentTick,
  dueUnits,
  matchFile,
  matchResult,
  matchSchema,
  matchStoreSchema,
  parseMatchFile,
  positionAt,
  resetMatch,
  startIssue,
  tickAt,
  type Match,
  type MatchAction,
  type MatchStore,
} from "../src/domain/match";
import {
  MATCH_STORAGE_KEY,
  clearMatchStorage,
  loadMatch,
  saveMatch,
} from "../src/lib/match-storage";
import MatchUnitCard from "../src/components/MatchUnitCard";
import { BattleStatus, DeleteMatchDialog } from "../src/components/BattleCompanion";
import Sidebar from "../src/components/Sidebar";
const card = (code: string) => cards.find((card) => card.code === code)!;
function squad(codes = ["ST01-U06", "ST01-U01", "EX01-U01"]) {
  return {
    ...codes.reduce(
      (build, code) =>
        setQuantity(
          build,
          card(code).id,
          (build.entries.find((entry) => entry.cardId === card(code).id)
            ?.quantity ?? 0) + 1,
        ),
      createBuild("squad"),
    ),
    name: "Test force",
    scenario: { name: "Test scenario", unitCount: codes.length, phases: 2 },
  };
}
function one(tl = 1): Match {
  const original = card("ST01-U01");
  if (original.kind !== "unit") throw Error();
  return createMatch(squad(["ST01-U01"]), [
    { ...original, stats: { ...original.stats, Timeline: tl } },
  ]);
}
function start(match: Match): Match {
  let next = match;
  if (!dueUnits(next).length) next = act(next, { type: "advanceRound" });
  return act(next, { type: "start", unitId: dueUnits(next)[0].id });
}
const commands = (match: Match, actions: MatchAction[]) =>
  actions.reduce(act, match);

describe("match setup and snapshots", () => {
  it("copies printed HP/VP/TL and keeps builds independent from later edits", () => {
    const force = squad();
    const original = JSON.stringify(force);
    const match = createMatch(force, cards);
    expect(
      match.units.map((unit) => [unit.code, unit.hp, unit.vp, unit.nextTick]),
    ).toEqual([
      ["ST01-U06", 13, 7, 1],
      ["ST01-U01", 15, 8, 2],
      ["EX01-U01", 14, 10, 3],
    ]);
    expect(match.units.every((unit) => !unit.deployed)).toBe(true);
    force.entries = [];
    expect(match.units).toHaveLength(3);
    expect(original).not.toEqual(JSON.stringify(force));
  });
  it("creates distinguishable Mass Produced instances", () => {
    const match = createMatch(squad(["EX01-U02", "EX01-U02"]), cards);
    expect(new Set(match.units.map((unit) => unit.id)).size).toBe(2);
    expect(match.units.map((unit) => unit.name)).toEqual([
      "Torohachi (Petite Mobile Suit) #1",
      "Torohachi (Petite Mobile Suit) #2",
    ]);
  });
  it("rejects unresolved cards and missing stats rather than treating them as zero", () => {
    const force = squad(["ST01-U01"]),
      unit = card("ST01-U01");
    if (unit.kind !== "unit") throw Error();
    expect(() => createMatch(force, [])).toThrow("unavailable");
    for (const stats of [
      { ...unit.stats, HP: null },
      { ...unit.stats, VP: "" },
      { ...unit.stats, Timeline: 0 },
    ])
      expect(() => createMatch(force, [{ ...unit, stats }])).toThrow("HP, VP");
    expect(
      createMatch(force, [{ ...unit, stats: { ...unit.stats, VP: 0 } }])
        .units[0].vp,
    ).toBe(0);
  });
  it("accepts only linked decks and preserves tactics references and use state", () => {
    const force = squad();
    const deck = {
      ...setQuantity(createBuild("deck"), card("ST01-T12").id, 1),
      squadId: force.id,
    };
    const match = createMatch(force, cards, { deck });
    expect(match.tactics[0].name).toBe("Claiming Vengeance");
    expect(
      act(match, { type: "tactic", cardId: match.tactics[0].cardId }).tactics[0]
        .used,
    ).toBe(true);
    expect(match.tactics[0].used).toBe(false);
    expect(() =>
      createMatch(force, cards, { deck: { ...deck, squadId: "other" } }),
    ).toThrow("belong");
  });
  it("enforces technical roster and phase bounds", () => {
    expect(() =>
      createMatch(
        setQuantity(squad(["EX01-U02"]), card("EX01-U02").id, 51),
        cards,
      ),
    ).toThrow("50");
    expect(() => createMatch(squad(), cards, { phases: 1 })).toThrow();
  });
  it("uses the builder phase setting with legacy fallback and explicit match overrides", () => {
    const force = squad();
    expect(createMatch({ ...force, phases: 4 }, cards).phases).toBe(4);
    expect(createMatch({ ...force, phases: 4 }, cards, { phases: 3 }).phases).toBe(3);
    expect(createMatch({ ...force, phases: undefined, scenario: { name: "Legacy", phases: 5 } }, cards).phases).toBe(5);
  });
});

describe("Timeline and activation rules (pp. 9–14)", () => {
  it("starts units in Reserve, deploys them on activation, and requires a primary action", () => {
    const match = one();
    const active = start(match);
    expect(active.units[0].deployed).toBe(true);
    expect(active.lastActor).toBe("me");
    expect(() => act(active, { type: "finishActivation" })).toThrow("primary");
    expect(() =>
      act(active, { type: "primary", kind: "attack", cost: 0 }),
    ).toThrow("whole number");
    const paid = act(active, { type: "primary", kind: "energize" });
    expect(paid.units[0].energy).toBe(1);
    expect(paid.units[0].nextTick).toBe(3);
    expect(() => act(paid, { type: "primary", kind: "dash" })).toThrow(
      "already",
    );
    expect(act(paid, { type: "finishActivation" }).active).toBeNull();
  });
  it("pays TL immediately and adds costs across the same activation", () => {
    const next = commands(start(one(2)), [
      { type: "primary", kind: "attack", cost: 3 },
      { type: "cost", amount: 8 },
    ]);
    expect(next.units[0].nextTick).toBe(13);
    expect(next.active?.spent).toBe(11);
    expect(positionAt(13)).toEqual({ phase: 2, round: 3 });
  });
  it("reproduces round 8 + 4 TL = phase 2 / round 2 without resetting the token", () => {
    let next = commands(start(one(8)), [
      { type: "primary", kind: "attack", cost: 4 },
      { type: "finishActivation" },
    ]);
    expect(next.round).toBe(8);
    expect(next.units[0].nextTick).toBe(12);
    expect(canEndPhase(next)).toBe(true);
    next = act(next, { type: "endPhase", me: 3, opponent: 1, lastActor: "me" });
    expect(next.phase).toBe(2);
    expect(next.round).toBe(1);
    expect(next.units[0].nextTick).toBe(12);
    next = act(next, { type: "advanceRound" });
    expect(currentTick(next)).toBe(12);
    expect(next.scores).toEqual({ me: 3, opponent: 1 });
    expect(next.log.some((entry) => entry.message.includes("Draw three"))).toBe(
      true,
    );
  });
  it("does not skip unresolved tokens or end a phase early", () => {
    const match = one();
    expect(() => act(match, { type: "advanceRound" })).toThrow("every token");
    expect(canEndPhase(match)).toBe(false);
    expect(() =>
      act(match, { type: "endPhase", me: 0, opponent: 0, lastActor: null }),
    ).toThrow("all tokens");
  });
  it("skips empty rounds but leaves phase-end scoring explicit", () => {
    const match = one(7);
    expect(act(match, { type: "advanceRound" }).round).toBe(7);
    const future = {
      ...match,
      units: match.units.map((unit) => ({ ...unit, nextTick: 11 })),
    };
    expect(canEndPhase(future)).toBe(true);
    expect(() => act(future, { type: "advanceRound" })).toThrow("phase-end");
  });
  it("requires a manual opening tie roll and then alternates players", () => {
    const force = squad(["ST01-U06"]);
    let match = createMatch(force, cards, { opponent: force });
    expect(actingSide(match)).toBeNull();
    expect(startIssue(match, match.units[0])).toContain("roll");
    match = act(match, { type: "firstPlayer", side: "me" });
    expect(startIssue(match, match.units[1])).toContain("Alternate");
    match = commands(match, [
      { type: "start", unitId: match.units[0].id },
      { type: "primary", kind: "dash" },
      { type: "finishActivation" },
    ]);
    expect(actingSide(match)).toBe("opponent");
    match = commands(match, [
      { type: "start", unitId: match.units[1].id },
      { type: "primary", kind: "dash" },
      { type: "finishActivation" },
      { type: "advanceRound" },
    ]);
    expect(match.round).toBe(3);
    expect(actingSide(match)).toBe("me");
  });
  it("activates the allied top token and sends arriving tokens to the bottom", () => {
    let match = createMatch(squad(["EX01-U02", "EX01-U02"]), cards);
    const [first, second] = match.units;
    expect(startIssue(match, second)).toContain("top token");
    match = act(match, { type: "stackUp", unitId: second.id });
    expect(startIssue(match, second)).toBeUndefined();
    match = commands(match, [
      { type: "start", unitId: second.id },
      { type: "primary", kind: "dash" },
      { type: "finishActivation" },
    ]);
    expect(
      match.units.find((unit) => unit.id === second.id)!.order,
    ).toBeGreaterThan(match.units.find((unit) => unit.id === first.id)!.order);
    expect(() => act(match, { type: "stackUp", unitId: first.id })).toThrow(
      "first activation",
    );
  });
  it("allows zero-cost additional actions without fulfilling the primary requirement", () => {
    const match = act(start(one()), { type: "cost", amount: 0 });
    expect(match.active?.primary).toBe(false);
    expect(() => act(match, { type: "finishActivation" })).toThrow("primary");
  });
  it("records Rescue as both a +2 TL primary and +2 VP, without paying twice", () => {
    const next = act(start(one()), { type: "primary", kind: "rescue" });
    expect(next.units[0].nextTick).toBe(3);
    expect(next.scores.me).toBe(2);
    expect(() => act(next, { type: "primary", kind: "rescue" })).toThrow(
      "already",
    );
  });
  it("records untracked opponent activations and forbids manual bypass of tracked tokens", () => {
    expect(act(one(), { type: "opponentActed" }).lastActor).toBe("opponent");
    const force = squad();
    expect(() =>
      act(createMatch(force, cards, { opponent: force }), {
        type: "opponentActed",
      }),
    ).toThrow("tracked token");
  });
  it("protects manual corrections from past rounds and active activations", () => {
    const match = act(one(5), { type: "advanceRound" });
    expect(() =>
      act(match, {
        type: "correctTimeline",
        unitId: match.units[0].id,
        phase: 1,
        round: 4,
      }),
    ).toThrow("past round");
    expect(() =>
      act(start(match), {
        type: "correctTimeline",
        unitId: match.units[0].id,
        phase: 2,
        round: 1,
      }),
    ).toThrow("Finish");
    const corrected = act(match, {
      type: "correctTimeline",
      unitId: match.units[0].id,
      phase: 2,
      round: 2,
    });
    expect(corrected.units[0].nextTick).toBe(12);
  });
});

describe("defeat, resources and scoring", () => {
  it("resolves defeat atomically: enemy VP, +2 TL, full HP, no statuses, Reserve, preserved resources", () => {
    let next = start(one());
    const id = next.units[0].id;
    next = commands(next, [
      { type: "primary", kind: "energize" },
      { type: "unitCounter", unitId: id, field: "shield", value: 2 },
      { type: "unitCounter", unitId: id, field: "shieldReady", value: 1 },
      { type: "unitCounter", unitId: id, field: "strength", value: 2 },
      { type: "status", unitId: id, status: "disarm" },
      { type: "unitCounter", unitId: id, field: "hp", value: 0 },
    ]);
    const original = structuredClone(next);
    const defeated = act(next, { type: "defeat", unitId: id });
    expect(next).toEqual(original);
    expect(defeated.active).toBeNull();
    expect(defeated.scores.opponent).toBe(defeated.units[0].vp);
    expect(defeated.units[0]).toMatchObject({
      nextTick: 5,
      hp: 15,
      statuses: [],
      deployed: false,
      energy: 1,
      upgrades: { shield: 2, strength: 2, speed: 0 },
      shieldReady: 1,
    });
    expect(() => act(defeated, { type: "defeat", unitId: id })).toThrow("once");
    const redeployed = start(defeated);
    expect(redeployed.units[0].deployed).toBe(true);
    expect(redeployed.units[0].shieldReady).toBe(2);
  });
  it("clears status only by toggle or defeat, and Reserve cannot gain statuses", () => {
    const initial = one(),
      id = initial.units[0].id;
    expect(() =>
      act(initial, { type: "status", unitId: id, status: "slow" }),
    ).toThrow("Reserve");
    const affected = act(start(initial), {
      type: "status",
      unitId: id,
      status: "slow",
    });
    expect(affected.units[0].statuses).toEqual(["slow"]);
    expect(
      act(affected, { type: "status", unitId: id, status: "slow" }).units[0]
        .statuses,
    ).toEqual([]);
  });
  it("bounds HP and active shields instead of inventing damage/shield resolution", () => {
    const match = one(),
      id = match.units[0].id;
    expect(() =>
      act(match, { type: "unitCounter", unitId: id, field: "hp", value: 16 }),
    ).toThrow("maximum");
    expect(() =>
      act(match, {
        type: "unitCounter",
        unitId: id,
        field: "shieldReady",
        value: 1,
      }),
    ).toThrow("exceed");
  });
  it("logs VP gains and corrections independently for each player", () => {
    const original = one();
    const scored = commands(original, [
      { type: "score", side: "me", amount: 2, reason: "Garrison" },
      { type: "score", side: "opponent", amount: 8, reason: "Unit defeated" },
      { type: "score", side: "opponent", amount: -1, reason: "Correction" },
    ]);
    expect(original.scores).toEqual({ me: 0, opponent: 0 });
    expect(scored.scores).toEqual({ me: 2, opponent: 7 });
    expect(scored.log.at(-1)?.message).toContain("Correction");
    expect(() =>
      act(scored, { type: "score", side: "me", amount: -3, reason: "Invalid" }),
    ).toThrow();
  });
  it("awards phase-end points once and resolves a tied final score by the last player to act", () => {
    const match = one();
    const end = {
      ...match,
      phase: 2,
      round: 10,
      units: match.units.map((unit) => ({ ...unit, nextTick: 21 })),
    };
    const finished = act(end, {
      type: "endPhase",
      me: 5,
      opponent: 5,
      lastActor: "opponent",
    });
    expect(finished.finished).toBe(true);
    expect(matchResult(finished)).toBe("opponent");
    expect(() =>
      act(finished, {
        type: "endPhase",
        me: 5,
        opponent: 5,
        lastActor: "opponent",
      }),
    ).toThrow("finished");
    expect(
      matchResult(
        act(end, {
          type: "endPhase",
          me: 3,
          opponent: 0,
          lastActor: "opponent",
        }),
      ),
    ).toBe("me");
    expect(
      matchResult(
        act(end, { type: "endPhase", me: 0, opponent: 0, lastActor: null }),
      ),
    ).toBe("unresolved");
  });
});

describe("explicit match lifecycle", () => {
  it("resets every gameplay counter while preserving the frozen force and scenario", () => {
    const initial = one();
    const unitId = initial.units[0].id;
    const played = commands(start(initial), [
      { type: "primary", kind: "energize" },
      { type: "unitCounter", unitId, field: "hp", value: 3 },
      { type: "unitCounter", unitId, field: "shield", value: 2 },
      { type: "unitCounter", unitId, field: "shieldReady", value: 1 },
      { type: "unitCounter", unitId, field: "speed", value: 1 },
      { type: "unitCounter", unitId, field: "strength", value: 2 },
      { type: "status", unitId, status: "slow" },
      { type: "score", side: "me", amount: 8, reason: "Objectives" },
      { type: "score", side: "opponent", amount: 3, reason: "Objectives" },
      { type: "notes", text: "Previous game notes" },
    ]);
    played.tactics = [
      {
        cardId: "frozen-tactic",
        name: "Saved tactic",
        code: null,
        quantity: 1,
        used: true,
      },
    ];
    played.deckName = "Frozen deck";
    const original = structuredClone(played);
    const reset = resetMatch(played);
    expect(played).toEqual(original);
    expect(reset.id).not.toBe(played.id);
    expect(reset).toMatchObject({
      name: played.name,
      squadId: played.squadId,
      squadName: played.squadName,
      scenario: played.scenario,
      phases: played.phases,
      deckName: played.deckName,
      phase: 1,
      round: 1,
      scores: { me: 0, opponent: 0 },
      finished: false,
      active: null,
      firstPlayer: null,
      lastActor: null,
      activationCount: 0,
      notes: "",
    });
    expect(reset.units).toEqual(initial.units);
    expect(reset.tactics).toEqual([{ ...played.tactics[0], used: false }]);
    expect(reset.log).toHaveLength(1);
  });
  it("closes an active match without adding VP or Timeline costs and rejects all edits", () => {
    const playing = act(start(one()), { type: "primary", kind: "rescue" });
    const original = structuredClone(playing);
    const closed = closeMatch(playing, "opponent");
    expect(playing).toEqual(original);
    expect(closed).toMatchObject({
      finished: true,
      active: null,
      lastActor: "opponent",
    });
    expect(closed.closedAt).toBeTruthy();
    expect(closed.scores).toEqual(playing.scores);
    expect(closed.units).toEqual(playing.units);
    expect(() =>
      act(closed, { type: "score", side: "me", amount: 1, reason: "Edit" }),
    ).toThrow("closed");
    expect(() => act(closed, { type: "notes", text: "Edit" })).toThrow(
      "closed",
    );
    expect(() => closeMatch(closed)).toThrow("already closed");
  });
  it("starts a fresh game from a closed snapshot without changing that result", () => {
    const closed = closeMatch(
      act(start(one()), { type: "primary", kind: "rescue" }),
    );
    const reset = resetMatch(closed);
    expect(reset.closedAt).toBeUndefined();
    expect(reset.finished).toBe(false);
    expect(reset.id).not.toBe(closed.id);
    expect(reset.scores).toEqual({ me: 0, opponent: 0 });
    expect(closed.scores.me).toBe(2);
    expect(closed.closedAt).toBeTruthy();
    expect(start(reset).active).not.toBeNull();
  });
  it("accepts older v1 files and preserves closed status on export and import", () => {
    const legacy = one();
    expect(Object.hasOwn(legacy, "closedAt")).toBe(false);
    expect(parseMatchFile(JSON.stringify(matchFile(legacy)))).toEqual(legacy);
    const closed = closeMatch(legacy);
    expect(parseMatchFile(JSON.stringify(matchFile(closed)))).toEqual(closed);
    expect(() => matchSchema.parse({ ...closed, finished: false })).toThrow();
  });
  it("refuses editable Undo history on closed results while allowing a reset to retain its old result", () => {
    const original = one();
    const closed = closeMatch(original);
    expect(() =>
      matchStoreSchema.parse({ ...matchFile(closed), undo: [original] }),
    ).toThrow("Undo");
    expect(
      matchStoreSchema.parse({ ...matchFile(closed), undo: [] }).match,
    ).toEqual(closed);
    expect(
      matchStoreSchema.parse({
        ...matchFile(resetMatch(closed)),
        undo: [closed],
      }).undo[0],
    ).toEqual(closed);
  });
  it("clears only match storage and reports a blocked removal", () => {
    const data = new Map([
      [MATCH_STORAGE_KEY, "match"],
      ["hangar.archive.v1", "archive"],
    ]);
    clearMatchStorage({
      removeItem: (key) => {
        data.delete(key);
      },
    });
    expect(data.has(MATCH_STORAGE_KEY)).toBe(false);
    expect(data.get("hangar.archive.v1")).toBe("archive");
    expect(() =>
      clearMatchStorage({
        removeItem: () => {
          throw Error("Storage blocked");
        },
      }),
    ).toThrow("Storage blocked");
  });
});

describe("match files and safe local persistence", () => {
  const store = (match: Match): MatchStore => ({
    ...matchFile(match),
    undo: [],
  });
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
    };
  };
  it("round-trips a complete match snapshot and its separate export", () => {
    const match = start(one());
    expect(parseMatchFile(JSON.stringify(matchFile(match)))).toEqual(match);
    const storage = memory();
    expect(loadMatch(storage)).toBeNull();
    saveMatch(storage, { ...store(match), undo: [one()] });
    expect(loadMatch(storage)?.match).toEqual(match);
    expect(loadMatch(storage)?.undo).toHaveLength(1);
  });
  it("preserves malformed saved data and refuses invalid/oversize imports", () => {
    const storage = memory();
    storage.setItem(MATCH_STORAGE_KEY, "{broken");
    expect(() => loadMatch(storage)).toThrow();
    expect(storage.getItem(MATCH_STORAGE_KEY)).toBe("{broken");
    expect(() => parseMatchFile(" ".repeat(2_000_001))).toThrow("2 MB");
    expect(() =>
      parseMatchFile(
        JSON.stringify({ ...matchFile(one()), game: "gundam-card-game" }),
      ),
    ).toThrow("Invalid");
    const match = one();
    expect(() =>
      matchSchema.parse({ ...match, units: [match.units[0], match.units[0]] }),
    ).toThrow();
    expect(() => matchSchema.parse({ ...match, round: 5 })).toThrow();
  });
  it("propagates quota failures without pretending the match was saved", () => {
    const value = store(one());
    expect(() =>
      saveMatch(
        {
          getItem: () => null,
          setItem: () => {
            throw Error("Quota");
          },
        },
        value,
      ),
    ).toThrow("Quota");
  });
  it("restores scores and Timeline together from an Undo snapshot", () => {
    const original = one();
    const changed = act(start(original), { type: "primary", kind: "rescue" });
    const storage = memory();
    saveMatch(storage, { ...store(changed), undo: [original] });
    const loaded = loadMatch(storage)!;
    saveMatch(storage, { ...loaded, match: loaded.undo[0], undo: [] });
    expect(loadMatch(storage)?.match).toEqual(original);
  });
});

it("exposes the companion in navigation and shows manual unit controls without false deployment", () => {
  const match = one(),
    unit = match.units[0];
  const html = renderToStaticMarkup(
    <MatchUnitCard
      unit={unit}
      match={match}
      card={card("ST01-U01")}
      onAction={() => {}}
      onDefeat={() => {}}
      onDetails={() => {}}
    />,
  );
  expect(html).toContain("RESERVE");
  expect(html).toContain("Deploy &amp; activate");
  expect(html).toContain("Energy, Upgrades &amp; status");
  expect(
    renderToStaticMarkup(
      <Sidebar
        view="match"
        navigate={() => {}}
        count={0}
        adminEnabled={false}
      />,
    ),
  ).toContain('href="/battle-companion" class="nav-item active"');
  expect(tickAt(2, 2)).toBe(12);
});

it("offers explicit permanent deletion and a backup for active and closed matches", () => {
  const active = start(one());
  for (const match of [active, closeMatch(active)]) {
    const html = renderToStaticMarkup(<DeleteMatchDialog match={match} onClose={() => {}} onDelete={() => {}} />);
    expect(html).toContain("Delete this match?");
    expect(html).toContain("This cannot be undone.");
    expect(html).toContain("Export before deleting");
    expect(html).toContain("Delete match permanently");
    expect(html).toContain("Cancel");
    expect(html).toContain("will remain in My archive");
    expect(html).not.toContain('disabled=""');
  }
});

it("keeps live score, turn and Undo together and makes closed results read-only", () => {
  const match = start(one());
  const callbacks = { onUndo: () => {}, onScoring: () => {} };
  const active = renderToStaticMarkup(<BattleStatus {...callbacks} match={match} canUndo />);
  expect(active).toContain('aria-label="Live match summary"');
  expect(active).toContain("Phase 1/2");
  expect(active).toContain("Round 1/10");
  expect(active).toContain("You activating");
  expect(active).toContain('aria-label="Record victory points"');
  const closed = renderToStaticMarkup(<BattleStatus {...callbacks} match={closeMatch(match)} canUndo />);
  expect(closed).toContain("closed, read-only");
  expect(closed).toContain('aria-label="View final match score"');
  expect(closed).toMatch(/disabled="" aria-label="Undo last action"/);
});

it("records modified primary costs while preserving the action effect", () => {
  const next = act(start(one()), {
    type: "primary",
    kind: "energize",
    cost: 1,
  });
  expect(next.units[0].nextTick).toBe(2);
  expect(next.units[0].energy).toBe(1);
  expect(next.active?.primary).toBe(true);
});
it("supports blocked deployment corrections without awarding defeat VP", () => {
  const active = start(one()),
    unitId = active.units[0].id;
  const next = commands(active, [
    { type: "primary", kind: "energize" },
    { type: "deployment", unitId, deployed: false },
    { type: "finishActivation" },
  ]);
  expect(next.units[0].deployed).toBe(false);
  expect(next.units[0].energy).toBe(1);
  expect(next.units[0].nextTick).toBe(3);
  expect(next.scores).toEqual({ me: 0, opponent: 0 });
});
