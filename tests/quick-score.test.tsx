import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { applyMatchAction, closeMatch, createMatch } from "../src/domain/match";
import QuickScoreDialog, { quickScoreReview } from "../src/components/QuickScoreDialog";

function fixture() {
  const unit = cards.find(card => card.code === "ST01-U01")!;
  return createMatch(setQuantity(createBuild("squad"),unit.id,1),cards,{firstPlayer:"me"});
}
describe("quick victory points", () => {
  it("previews the chosen player total without mutating the match", () => {
    const match = fixture();
    match.scores.me=8;
    match.scores.opponent=12;
    const before=structuredClone(match);
    expect(quickScoreReview(match,"me",2)).toEqual({projected:10,error:null});
    expect(quickScoreReview(match,"opponent",-3)).toEqual({projected:9,error:null});
    expect(match).toEqual(before);
  });
  it("matches domain bounds for changes and totals and rejects empty changes", () => {
    const match=fixture();
    for (const amount of [0,0.5,NaN,10000,-10000]) expect(quickScoreReview(match,"me",amount).error).toBeTruthy();
    expect(quickScoreReview(match,"me",-1).error).toBeTruthy();
    match.scores.me=999998;
    expect(quickScoreReview(match,"me",1).error).toBeNull();
    expect(applyMatchAction(match,{type:"score",side:"me",amount:1,reason:"Test"}).scores.me).toBe(999999);
    expect(quickScoreReview(match,"me",2).error).toBeTruthy();
  });
  it("shows final and closed scores without writable forms", () => {
    const original=fixture();
    for (const match of [{...original,finished:true},closeMatch(original)]) {
      expect(quickScoreReview(match,"me",2).error).toBeTruthy();
      const html=renderToStaticMarkup(<QuickScoreDialog match={match} onClose={()=>{}} onRecord={()=>true}/>);
      expect(html).toContain("read-only");
      expect(html).not.toContain("<form");
      expect(html).not.toContain('type="submit"');
    }
  });
  it("offers quick changes, projected score, reason and cancel in one dialog", () => {
    const html=renderToStaticMarkup(<QuickScoreDialog match={fixture()} onClose={()=>{}} onRecord={()=>true}/>);
    expect(html.match(/<dialog\b/g)).toHaveLength(1);
    for (const text of ["+1 VP","+2 VP","+3 VP","VP change","Reason","Objective","Cancel","0 → 2 VP"]) expect(html).toContain(text);
  });
});
