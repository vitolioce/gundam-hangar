import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cards } from "./fixtures/bandai";
import { createBuild, setQuantity } from "../src/domain/builds";
import { tacticsEligibility } from "../src/domain/rules";
import MatchSetupReview, { matchSetupReview } from "../src/components/MatchSetupReview";

const card = (code: string) => cards.find(item => item.code === code)!;
const force = () => ["ST01-U01", "ST01-U02", "ST01-U04"].reduce((build, code) => setQuantity(build, card(code).id, 1), createBuild("squad"));
const deck = (squad: ReturnType<typeof force>, count: number) => ({ ...createBuild("deck"), squadId:squad.id,
  entries:cards.filter(item => item.kind === "tactics" && tacticsEligibility(item,squad,cards).allowed).slice(0,count).map(item => ({cardId:item.id,quantity:1})) });

describe("pre-match review", () => {
  it("rechecks the chosen deck against planned phases without changing the saved squad", () => {
    const squad = force(), tactics = deck(squad,12);
    const before = structuredClone(squad);
    const base = {squad,deck:tactics,cards,builds:[squad,tactics]};
    expect(matchSetupReview({...base,phases:3}).state).toBe("ready");
    expect(matchSetupReview({...base,phases:2}).needsPracticeConfirmation).toBe(true);
    expect(matchSetupReview({...base,phases:5}).tacticsTarget).toBe(18);
    expect(squad).toEqual(before);
  });
  it("keeps optional manual opponent and tactics tracking clear without forcing practice", () => {
    const squad = force();
    const props = {squad,cards,builds:[squad],phases:2};
    expect(matchSetupReview(props).state).toBe("ready");
    expect(matchSetupReview(props).needsPracticeConfirmation).toBe(false);
    const html = renderToStaticMarkup(<MatchSetupReview {...props}/>);
    expect(html).toContain("Manual opponent mode");
    expect(html).toContain("No tactics deck selected");
    expect(html).toContain("9 different tactics cards required.");
    expect(html).toContain("full turn order cannot be checked");
  });
  it("offers explicit practice for draft squads and marks wrong deck links and invalid phases separately", () => {
    const squad = setQuantity(createBuild("squad"),card("ST01-U01").id,1);
    const props = {squad,cards,builds:[squad],phases:2};
    expect(matchSetupReview(props).state).toBe("draft");
    const html = renderToStaticMarkup(<MatchSetupReview {...props} onPracticeChange={() => {}}/>);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("Start a practice match");
    const wrong = {...deck(squad,9),squadId:"other"};
    expect(matchSetupReview({...props,deck:wrong}).mismatchedDeck).toBe(true);
    for (const phases of [1,NaN,2.5,101]) expect(matchSetupReview({...props,phases}).validPhases).toBe(false);
  });
});
