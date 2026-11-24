import { t, createMessageCatalog } from "../../i18n";
import { totalCards } from "../builds";
import { requiredSquadSize, validateBuild } from "../rules";
import type { Build, Card, UnitCard } from "../schemas";
import { analyzeWeaponDamage, listDamageWeapons, type DamageWeapon } from "./damage-analysis";
import { findSynergies } from "./synergies";
import { analyzeTacticsDeck, proposeDeckChanges } from "./tactics-architect";
import type { printedDataSchema } from "./printed";
import type { z } from "zod";

type Role = "defense" | "mobility" | "control";
// Explicit references to printed sections. Tactics references identify the whole card.
const unitCapabilities: Record<string, Partial<Record<Role, string[]>>> = {
  "EX02-U03": { mobility: ["Shackle Claw", "Iśvara B Type Direct"], control: ["Shackle Claw", "Sundering Strike"] },
  "EX02-U02": { mobility: ["Beam Arquebus", "Corax Direct", "Hover"], control: ["Lockdown"] },
  "EX02-U01": { defense: ["Challenge"], mobility: ["BIT Stave Direct"], control: ["BIT Stave Direct"] },
  "EX01-U03": { mobility: ["Beam Rifle", "Jet Through"], control: ["Twin-Barreled Grenade Launcher"] },
  "EX01-U02": { defense: ["Supply", "Material Transfer"] },
  "EX01-U01": { defense: ["Newtype Destroyer"] },
  "PA01-U03": { control: ["120mm Low-Recoil Cannons"] },
  "PA01-U02": { control: ["Stunning Shot", "240mm Low-Recoil Cannon"] },
  "PA01-U01": { defense: ["Challenge"], control: ["Toss Away", "Beam Rifle", "Beam Saber"] },
  "ST01-U06": { mobility: ["Alaya-Vijnana Type E System"], control: ["Hunter's Edge"] },
  "ST01-U05": { mobility: ["Hover"], control: ["Heat Rod", "No Escape"] },
  "ST01-U04": { mobility: ["Three-Times Faster", "Zaku Bazooka"], control: ["Heat Hawk"] },
  "ST01-U03": { mobility: ["Alaya-Vijnana Exertion"], control: ["Rex Claws", "Tail Blade"] },
  "ST01-U02": { mobility: ["Hover", "Beam Saber"] },
  "ST01-U01": { mobility: ["Frenzied Charge"] },
  "DX01-U01": { mobility: ["Federation Icon"], control: ["Beam Rifle"] },
  "DX01-U02": { control: ["240mm Low-Recoil Cannon", "Beam Rifle", "Cowardly Shot"] },
  "DX01-U03": { defense: ["Entrenched"], control: ["120mm Low-Recoil Cannons"] },
  "DX01-U04": { defense: ["Guard", "Challenge"], control: ["Beam Spray Gun"] },
  "DX01-U05": { defense: ["Emergency Repairs"], mobility: ["Attitude Control Vernier", "Hover"] },
  "DX01-U05A": { defense: ["Emergency Repairs"], mobility: ["Attitude Control Vernier", "Hover"] },
  "DX01-U06": { defense: ["Battlefield Assistance"] },
  "DX01-U07": { mobility: ["Push Through"], control: ["Knuckle Shield", "Push Through"] },
  "DX01-U08": { mobility: ["Hover"], control: ["Heat Saber"] },
  "DX01-U09": { defense: ["Emergency Escape"], mobility: ["Hover"], control: ["Waist Mega Particle Cannon"] },
  "DX01-U09A": { mobility: ["Hover"] },
  "DX01-U10": { mobility: ["Mine Pack Thrusters"], control: ["Heat Hawk", "Machine Gun", "Mine Cluster"] },
  "DX01-U11": { mobility: ["Hover"], control: ["120mm Machine Gun"] },
  "DX01-U11A": { mobility: ["Hover"], control: ["120mm Machine Gun"] },
  "DX01-U12": {},
};
const tacticsCapabilities: Record<Role, string[]> = {
  defense: ["EX02-T09", "EX02-T07", "EX01-T09", "EX01-T06", "PA01-T09", "ST01-T17", "ST01-T13", "ST01-T09", "ST01-T05", "ST01-T03",
    "DX01-T04", "DX01-T11", "DX01-T12", "DX01-T14", "DX01-T15", "DX01-T27"],
  mobility: ["EX02-T03", "EX02-T01", "EX01-T04", "EX01-T02", "PA01-T03", "ST01-T14", "ST01-T10", "ST01-T07", "ST01-T03",
    "DX01-T02", "DX01-T06", "DX01-T09", "DX01-T17", "DX01-T19", "DX01-T22", "DX01-T32", "DX01-T34", "DX01-T36"],
  control: ["EX02-T06", "EX02-T02", "PA01-T03", "ST01-T12", "ST01-T04",
    "DX01-T03", "DX01-T07", "DX01-T13", "DX01-T19", "DX01-T25", "DX01-T29"],
};

export function validateWeaknessCapabilities(printed: z.infer<typeof printedDataSchema>) {
  for (const [code, capabilities] of Object.entries(unitCapabilities)) {
    const card = printed.cards.find(item => item.code === code && item.code.includes("-U"));
    if (!card || Object.values(capabilities).flat().some(name =>
      card.sections.filter(section => section.name === name).length !== 1,
    )) throw new Error(t("squad-weakness.p0.invalid.weakness.capability.reference", { p0: code }));
  }
  for (const codes of Object.values(tacticsCapabilities)) {
    if (new Set(codes).size !== codes.length || codes.some(code =>
      !printed.cards.some(card => card.code === code && card.code.includes("-T")),
    )) throw new Error("Invalid Tactics capability reference.");
  }
}

export type WeaknessGroup = "offense" | "defense" | "mobility" | "dependencies";
export interface WeaknessObservation {
  id: string;
  group: WeaknessGroup;
  confidence: "Verified" | "Conditional" | "Insufficient data";
  attention?: true;
  title: string;
  evidence: string[];
  impact: string;
  actions: string[];
  limitations: string;
}

type Profile = { card: UnitCard; weapons: DamageWeapon[]; hp?: number };
type Member = Profile & { quantity: number };

export async function loadWeaknessProfiles(verified: readonly Card[]) {
  return Promise.all(verified.filter(card => card.kind === "unit").map(async card => {
    const hp = card.stats.HP;
    const numeric = typeof hp === "string" && /^\d+$/.test(hp.trim()) ? Number(hp) : hp;
    return { card, weapons: await listDamageWeapons(card),
      hp: typeof numeric === "number" && Number.isSafeInteger(numeric) && numeric > 0 ? numeric : undefined };
  }));
}

const countCopies = (members: Member[]) => members.reduce((sum, member) => sum + member.quantity, 0);
const named = (member: Member) => `${member.card.name}${member.quantity > 1 ? ` ×${member.quantity}` : ""}`;
const reach = (profile: Profile) => Math.max(0, ...profile.weapons.flatMap(weapon =>
  weapon.range.kind === "numeric" ? [weapon.range.value] : [],
));
const sectionsFor = (member: Member, role: Role) => unitCapabilities[member.card.code ?? ""]?.[role] ?? [];

function reachAlternative(squad: Build, builds: Build[], catalog: Card[], members: Member[], profiles: Profile[], text: typeof t) {
  const linked = builds.filter(item => item.kind === "deck" && item.squadId === squad.id);
  for (const candidate of profiles.filter(profile => reach(profile) > 2 && !members.some(member => member.card.id === profile.card.id))) {
    for (const current of members.filter(member => reach(member) <= 2)) {
      const entries = squad.entries.flatMap(entry => entry.cardId !== current.card.id ? [entry] :
        entry.quantity > 1 ? [{ ...entry, quantity: entry.quantity - 1 }] : []);
      const preview = { ...squad, entries: [...entries, { cardId: candidate.card.id, quantity: 1 }] };
      if ([preview, ...linked].some(build => validateBuild(build, catalog, [preview, ...linked]).some(issue => issue.severity === "error"))) continue;
      return text("squad-weakness.try.one.p0.range.p1.in.place.of.one", { p0: candidate.card.name, p1: reach(candidate), p2: current.card.name });
    }
  }
}

export async function analyzeSquadWeakness({
  squad, deck, builds, catalog, verified, profiles,
}: {
  squad: Build; deck?: Build; builds: Build[]; catalog: Card[]; verified: Card[]; profiles: Profile[];
}) {
  const { text: t, messages } = createMessageCatalog();
  const linked = deck?.kind === "deck" && deck.squadId === squad.id ? deck : undefined;
  const members = squad.entries.flatMap(entry => {
    const profile = profiles.find(item => item.card.id === entry.cardId);
    return profile ? [{ ...profile, quantity: entry.quantity }] : [];
  });
  const total = totalCards(squad);
  const known = countCopies(members);
  const required = requiredSquadSize(squad);
  const squadLegal = !validateBuild(squad, catalog, builds).some(issue => issue.severity === "error");
  const result: WeaknessObservation[] = [];
  const { matches, skipped } = findSynergies({ squad, deck: linked, catalog, verified });
  const supported = matches.filter(match => match.relationship.status !== "pending" &&
    (!match.tactic || (match.tactic.allowed && match.tactic.deckState === "in-deck")));
  const analysis = linked && analyzeTacticsDeck(squad, linked, catalog, verified);
  const deckCoverage = analysis ? {
    known: analysis.selected.reduce((sum, row) => sum + (row.verified ? row.quantity : 0), 0),
    total: analysis.total,
    legal: analysis.legal,
  } : undefined;
  const proposals = linked && analysis ? proposeDeckChanges(squad, linked, catalog, analysis).filter(item => item.legal) : [];
  const deckEvidence = (role: Role) => analysis ? analysis.selected.filter(row =>
    row.verified && row.eligibility.allowed && tacticsCapabilities[role].includes(row.card.code ?? ""),
  ) : [];
  const tacticAction = (role: Role) => {
    const proposal = proposals.find(item => tacticsCapabilities[role].includes(item.add.card.code ?? ""));
    return proposal ? t("squad-weakness.preview.p0.p1.in.tactics.architect.p2", { p0: proposal.add.card.name, p1: proposal.remove ? t("weakness.replacement", { name: proposal.remove.name }) : " as an addition", p2: proposal.gained[0].relationship.title }) : undefined;
  };

  const numeric = members.filter(member => reach(member) > 0);
  const extended = numeric.filter(member => reach(member) > 2);
  const area = members.some(member => member.weapons.some(weapon => weapon.range.kind === "SP"));
  const missingReach = members.some(member => member.weapons.length === 0) || known < total;
  if (!numeric.length || missingReach) {
    result.push({
      id: "range-coverage", group: "offense", confidence: "Insufficient data",
      title: "Weapon coverage is incomplete",
      evidence: [t("squad-weakness.p0.of.p1.selected.copies.have.a.verified.numeric", { p0: countCopies(numeric), p1: total })],
      impact: "Unresolved cards or weapons can change the apparent reach of the squad.",
      actions: [], limitations: "Custom, edited and unavailable cards are excluded from official weapon analysis. SP uses its printed diagram.",
    });
  }
  if (numeric.length && extended.length === 0 && !missingReach) {
    const alternative = reachAlternative(squad, builds, catalog, members, profiles, t);
    result.push({
      id: "short-reach", group: "offense", confidence: area || total !== required ? "Conditional" : "Verified", attention: true,
      title: "Numeric weapons reach at most two hexes",
      evidence: numeric.map(member => t("squad-weakness.p0.max.numeric.range.p1", { p0: named(member), p1: reach(member) })),
      impact: "An opponent can make the squad spend movement before attacking on open ground. Close objectives may favor this roster.",
      actions: [alternative ?? "Use terrain or nearby objectives to approach within the printed Range."],
      limitations: "Two hexes marks a short approach in this report, not a balance cutoff. SP patterns, line of sight and the scenario can change practical reach.",
    });
  } else if (countCopies(extended) === 1 && known > 1 && !missingReach) {
    const [source] = extended;
    const alternative = reachAlternative(squad, builds, catalog, members, profiles, t);
    result.push({
      id: "reach-concentration", group: "offense", confidence: total !== required ? "Conditional" : "Verified", attention: true,
      title: "One unit provides numeric reach beyond two hexes",
      evidence: [t("squad-weakness.p0.max.numeric.range.p1", { p0: named(source), p1: reach(source) }), t("squad-weakness.p0.other.copies.have.no.numeric.weapon.beyond.range", { p0: known - 1 })],
      impact: "If this unit is in Reserve or cannot see the target, longer numeric attacks may be unavailable.",
      actions: [alternative ?? "Keep another unit positioned to contest an objective while the ranged unit repositions or redeploys."],
      limitations: "This compares printed numeric ranges. SP patterns and Tactics can offer other attack options.",
    });
  }
  if (numeric.length) {
    const benchmarks = await Promise.all(numeric.slice(0, 5).map(async member => {
      const weapon = [...member.weapons].filter(item => !item.rules.missing)
        .sort((a, b) => b.strength - a.strength || a.timelineCost - b.timelineCost || a.name.localeCompare(b.name))[0];
      if (!weapon) return undefined;
      const report = await analyzeWeaponDamage(member.card, weapon.name, { accuracy: 0, activeShields: 0 },
        { strengthUpgrades: 0, values: {}, afterRoll: "none" });
      return report.status === "calculated"
        ? t("squad-weakness.p0.p1.p2.expected.damage.p3.tl", { p0: member.card.name, p1: weapon.name, p2: report.gross.expected.toFixed(2), p3: weapon.timelineCost })
        : undefined;
    }));
    const evidence = benchmarks.filter(item => item !== undefined);
    if (evidence.length) result.push({
      id: "damage-options", group: "offense", confidence: "Conditional",
      title: "Baseline damage options",
      evidence, impact: "These examples show alternative attacks and what they cost on the Timeline.",
      actions: ["Use Attack Lab to compare these weapons against the actual target’s HP and Shields."],
      limitations: "One highest-printed-Strength modeled weapon per listed unit, up to five units. Accuracy 0, no Shields, conditional options off, damage per eligible target. This does not rank the weapons.",
    });
  }
  const tacticAttacks = analysis && analysis.selected.filter(row =>
    row.verified && row.eligibility.allowed && row.category === "Attack",
  );
  if (tacticAttacks && tacticAttacks.length > 0) result.push({
    id: "tactics-attacks", group: "offense", confidence: "Conditional",
    title: "The selected deck adds attack options",
    evidence: tacticAttacks.map(row => row.card.name),
    impact: "These attacks may offer an alternative when the unit’s own weapons cannot address the same situation.",
    actions: ["Check the printed range, eligible attacker and timing before planning around a Tactics attack."],
    limitations: "This lists verified attack cards in the deck. Their draw timing, target and damage are not evaluated here.",
  });

  const withHp = members.filter(member => member.hp !== undefined);
  if (countCopies(withHp) !== total || total === 0) result.push({
    id: "hp-coverage", group: "defense", confidence: "Insufficient data",
    title: "Durability comparison is incomplete",
    evidence: [t("squad-weakness.p0.of.p1.selected.copies.have.verified.hp", { p0: countCopies(withHp), p1: total })],
    impact: "The available HP cannot describe the full squad.", actions: [],
    limitations: "Active Shields and other defenses require a game state. No survival score is inferred.",
  });
  if (withHp.length > 1) {
    const hp = withHp.map(member => member.hp!);
    const low = Math.min(...hp), high = Math.max(...hp);
    const uniqueHigh = countCopies(withHp.filter(member => member.hp === high)) === 1 && countCopies(withHp) === total;
    if (low !== high) result.push({
      id: "hp-spread", group: "defense", confidence: "Verified",
      title: uniqueHigh ? "One unit has the highest printed HP" : "Verified units have different printed HP",
      evidence: withHp.filter(member => member.hp === low || member.hp === high)
        .map(member => t("squad-weakness.p0.p1.hp", { p0: named(member), p1: member.hp! })),
      impact: uniqueHigh ? "If the higher-HP unit is unavailable, the other units may need more cover or a defensive response against the same attack."
        : "Lower-HP units may need cover or a defensive response when exposed to the same incoming attack.",
      actions: ["Compare incoming damage against the actual HP and active Shields of the intended defender."],
      limitations: "Printed HP excludes upgrades, current damage, Shields, terrain and targeting effects.",
    });
  }

  for (const role of ["defense", "mobility", "control"] as const) {
    const sources = members.filter(member => sectionsFor(member, role).length);
    const fromDeck = deckEvidence(role);
    const group = role === "defense" ? "defense" : "mobility";
    const label = role === "defense" ? "Defensive support" : role === "mobility" ? "Movement effects" : "Control effects";
    const deckOnly = sources.length === 0 && fromDeck.length > 0;
    const single = countCopies(sources) === 1 && known > 1;
    const action = tacticAction(role);
    result.push({
      id: `role-${role}`, group, confidence: sources.length || fromDeck.length ? "Conditional" : "Insufficient data",
      ...(deckOnly || single ? { attention: true as const } : {}),
      title: deckOnly ? t("squad-weakness.p0.documented.only.in.the.selected.deck", { p0: label })
        : single ? t("squad-weakness.p0.on.one.documented.unit", { p0: label })
        : sources.length || fromDeck.length ? t("squad-weakness.p0.available.through.documented.effects", { p0: label }) : t("squad-weakness.no.p0.annotated.for.this.selection", { p0: label }),
      evidence: [
        ...sources.map(member => t("weakness.unitEvidence", { name: named(member), sections: sectionsFor(member, role).join(", ") })),
        ...fromDeck.map(row => t("squad-weakness.selected.deck.p0.p1.p2", { p0: row.card.name, p1: row.quantity, p2: row.card.code === "ST01-T13" ? " · grants 1 Shield Upgrade" : "" })),
        ...(sources.length || fromDeck.length ? [] : ["No matching verified capability reference in this selection."]),
      ],
      impact: role === "defense" ? "Retargeting, mitigation or repair may protect a unit when their own conditions are met."
        : role === "mobility" ? "Repositioning may help the squad reach an objective or an eligible target."
        : "Status, displacement or Timeline effects may interrupt a planned activation or attack.",
      actions: action ? [action] : fromDeck.length ? [t("squad-weakness.keep.p0.in.mind.when.planning.the.relevant.play", { p0: fromDeck[0].card.name })]
        : sources.length ? ["Review the printed trigger before relying on this option."] : [],
      limitations: role === "mobility"
        ? "Effects may apply only to a component or movement type. Standard movement remains available. Tactics require a draw and a legal play window."
        : "Only annotated special effects are listed. Tactics require a draw and a legal play window. Active Shields are unknown.",
    });
  }

  const dependencies = members.map(member => ({
    member, uses: supported.filter(match => match.evidence.some(ref => ref.card.id === member.card.id)),
  })).sort((a, b) => b.uses.length - a.uses.length);
  const lead = dependencies[0];
  if (lead && lead.uses.length > 1 && lead.member.quantity === 1 && known > 1 &&
    lead.uses.length > (dependencies[1]?.uses.length ?? 0)) {
    result.push({
      id: "synergy-dependency", group: "dependencies", confidence: "Conditional", attention: true,
      title: "Several documented combinations share one unit",
      evidence: [t("squad-weakness.p0.is.named.in.p1.combinations", { p0: named(lead.member), p1: lead.uses.length }),
        ...lead.uses.slice(0, 3).map(match => t("weakness.combination", { title: match.relationship.title, conditions: match.relationship.conditions[0] }))],
      impact: "Reserve, positioning or a missed trigger can postpone several options at once.",
      actions: ["Plan an activation or objective route that remains useful while this unit is unavailable."],
      limitations: "Counts come from documented synergies, including eligible Tactics present in the selected deck. The list does not estimate combo strength or likelihood.",
    });
  }
  if (linked && analysis) {
    const tactics = analysis.selected.filter(row => row.verified && row.eligibility.allowed && row.synergies.length)
      .sort((a, b) => b.synergies.length - a.synergies.length || a.card.name.localeCompare(b.card.name));
    if (tactics.length > 0) result.push({
      id: "tactics-dependency", group: "dependencies", confidence: "Conditional",
      title: "Some combinations depend on a specific draw",
      evidence: tactics.flatMap(row => [
        t("squad-weakness.p0.p1.p2.documented.interaction.s", { p0: row.card.name, p1: row.quantity, p2: row.synergies.length }),
        ...row.synergies.map(match => t("weakness.combination", { title: match.relationship.title, conditions: { messages: match.relationship.conditions, separator: " " } })),
      ]),
      impact: "Deck membership does not guarantee that the card is in hand when the trigger occurs.",
      actions: ["Keep a unit-based option available for activations when this card is unavailable."],
      limitations: "Hand, position, resources and play windows are not observed.",
    });
  }
  return { observations: result.sort((a, b) => Number(Boolean(b.attention)) - Number(Boolean(a.attention))),
    known, total, required, squadLegal, skipped, deckCoverage, messages };
}
