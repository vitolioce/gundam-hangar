import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useEffect, useId, useState } from "react";
import type { Card } from "../domain/schemas";
import {
  analyzeWeaponDamage, damageModifierFields, damageOptionCards, listDamageWeapons,
  type AfterRoll, type DamageSetup, type DamageWeapon,
} from "../domain/intelligence/damage-analysis";
import { SectionHeading } from "./ui";
import "../styles/analysis-tools.css";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import "../styles/attack-lab.css";

async function loadOptions(cards: readonly Card[]) {
  const [units, options] = await Promise.all([
    Promise.all(cards.map(async card => ({
      card, weapons: await listDamageWeapons(card),
    }))),
    damageOptionCards(cards),
  ]);
  return { units: units.filter(unit => unit.weapons.length), ...options };
}

type Options = Awaited<ReturnType<typeof loadOptions>>;
type Calculation = Awaited<ReturnType<typeof analyzeWeaponDamage>> | { status: "unsupported"; reason: string };
type Calculated = Extract<Calculation, { status: "calculated" }>;
type Mode = "gross" | "net" | "received";
const modeNames = { gross: "Gross damage", net: "Damage after Shields", received: "Actual HP lost" };
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 5 });
function formatProbability(value: number) {
  const formatted = percent.format(value);
  if (value > 0 && formatted === "0%") return "<0.00001%";
  if (value < 1 && formatted === "100%") return ">99.99999%";
  return formatted;
}

export default function AttackLab({ cards }: { cards: readonly Card[] }) {
  useLocale();
  const [loaded, setLoaded] = useState<{ catalog: readonly Card[]; options?: Options }>();
  useEffect(() => {
    let current = true;
    loadOptions(cards).then(
      options => { if (current) setLoaded({ catalog: cards, options }); },
      () => { if (current) setLoaded({ catalog: cards }); },
    );
    return () => { current = false; };
  }, [cards]);

  const current = loaded?.catalog === cards ? loaded : undefined;
  return <section className="analysis-tools attack-lab">
    <SectionHeading eyebrow={t("analysisheading.analysis.tools")} title={t("dashboard.attack.lab")} />
    <p className="page-intro">{t("attacklab.choose.an.attack.to.see.its.likely.damage.and")}</p>
    {!current && <p className="analysis-status" role="status">{t("attacklab.checking.the.attack.catalog")}</p>}
    {current && !current.options && <p className="analysis-status" role="alert">{t("attacklab.card.verification.is.unavailable.open.hangar.over.https.or")}</p>}
    {current?.options && (current.options.units.length
      ? <DamageWorkspace options={current.options} />
      : <p className="analysis-status" role="status">{t("attacklab.no.verified.official.attack.profiles.are.available.in.this")}</p>)}
  </section>;
}

function DamageWorkspace({ options }: { options: Options }) {
  useLocale();
  const [accuracy, setAccuracy] = useState("0");
  const [shields, setShields] = useState("0");
  const [hp, setHp] = useState("");
  const [threshold, setThreshold] = useState("5");
  const [view, setView] = useState<Mode>("net");
  const [compare, setCompare] = useState(false);
  const [compared, setCompared] = useState(false);
  const mode = view === "received" && !hp ? "net" : view;
  const context = { accuracy, shields, hp, threshold, mode };
  return <>
    <details className="attack-lab-panel damage-settings">
      <summary>{t("attacklab.advanced.options")}<small>{localize(shields || "—")} {t("attacklab.shields")} {localize(hp ? t("attacklab.p0.target.hp", { p0: hp }) : "No HP cap")} {t("attacklab.accuracy.modifier")} {localize(accuracy || "—")}</small>
      </summary>
      <div className="damage-toolbar">
        <label className="attack-lab-field">{t("attacklab.damage.shown")}<select value={mode} onChange={event => setView(event.target.value as Mode)}>
            <option value="gross">{localize(modeNames.gross)}</option>
            <option value="net">{localize(modeNames.net)}</option>
            <option value="received" disabled={!hp}>{localize(modeNames.received)}</option>
          </select>
        </label>
        <label className="attack-lab-option damage-compare">
          <input type="checkbox" checked={compare} onChange={event => {
            setCompare(event.target.checked);
            if (event.target.checked) setCompared(true);
          }} />
          {t("attacklab.compare.a.b")}</label>
      </div>
      <div className="attack-lab-fields">
        <label className="attack-lab-field">{t("attacklab.accuracy.modifier.2")}<input type="number" step={1} value={accuracy} onChange={event => setAccuracy(event.target.value)} />
        </label>
        <label className="attack-lab-field">{t("attacklab.active.shields")}<input type="number" min={0} step={1} value={shields} onChange={event => setShields(event.target.value)} />
        </label>
        <label className="attack-lab-field">{t("attacklab.target.hp.optional")}<input type="number" min={1} step={1} placeholder={t("attacklab.no.hp.cap")} value={hp} onChange={event => setHp(event.target.value)} />
        </label>
        <label className="attack-lab-field">{t("attacklab.damage.goal")}<input type="number" min={0} step={1} value={threshold} onChange={event => setThreshold(event.target.value)} />
        </label>
      </div>
      <p className="attack-lab-note">{t("attacklab.gross.damage.is.before.shields.actual.hp.lost.is")}</p>
    </details>
    {compare && <p className="damage-comparison-note" role="status">{t("attacklab.a.and.b.share.target.settings.and.use.the")}</p>}
    <div className={compare ? "attack-lab-pair damage-configurations" : "damage-configurations"}>
      <DamageConfiguration options={options} context={context} side={compare ? "A" : undefined} compare={compare} />
      {compared && <div className="damage-comparison-b" hidden={!compare}>
        <DamageConfiguration options={options} context={context} side="B" compare={compare} />
      </div>}
    </div>
  </>;
}

type Context = { accuracy: string; shields: string; hp: string; threshold: string; mode: Mode };
const freshSetup = (): DamageSetup => ({ strengthUpgrades: 0, afterRoll: "none", values: {} });

function DamageConfiguration({ options, context, side, compare }: { options: Options; context: Context; side?: "A" | "B"; compare: boolean }) {
  useLocale();
  const [unit, setUnit] = useState(() => options.units.find(item => item.card.code === "ST01-U04") ?? options.units[0]);
  const [weapon, setWeapon] = useState(() => unit.weapons[side === "B" ? 0 : unit.weapons.length - 1]);
  const [setup, setSetup] = useState(freshSetup);
  const [answer, setAnswer] = useState<{ key: string; result: Calculation }>();
  const { accuracy, shields, hp, mode, threshold } = context;
  const key = JSON.stringify([unit.card.id, weapon.name, accuracy, shields, hp, setup]);
  useEffect(() => {
    let current = true;
    analyzeWeaponDamage(unit.card, weapon.name, {
      accuracy: accuracy === "" ? NaN : Number(accuracy),
      activeShields: shields === "" ? NaN : Number(shields),
      hp: hp === "" ? undefined : Number(hp),
    }, setup).then(
      result => { if (current) setAnswer({ key, result }); },
      () => { if (current) setAnswer({ key, result: { status: "unsupported", reason: "Card verification failed." } }); },
    );
    return () => { current = false; };
  }, [accuracy, shields, hp, key, setup, unit, weapon]);
  const result = answer?.key === key ? answer.result : undefined;
  const fields = damageModifierFields(weapon);
  const permet = weapon.rules.modifiers?.includes("permetBurst");
  const inspiring = options.inspiring && unit.card.code !== "PA01-U01";
  const tactical = [...(weapon.rules.tactical ?? []), ...weapon.unitNotes];
  const critical = weapon.rules.critical;
  const fixedBonus = critical?.kind === "fixed" ? critical.amount : weapon.effect?.criticalDamageBonus;
  const automatic: string[] = [];
  if (weapon.accuracy) automatic.push(t("attacklab.printed.accuracy.p0.p1", { p0: weapon.accuracy > 0 ? "+" : "", p1: weapon.accuracy }));
  if (weapon.rules.criticalFrom) automatic.push(t("attacklab.natural.p0.10.are.criticals", { p0: weapon.rules.criticalFrom }));
  if (critical?.kind === "per-critical") automatic.push(t("attacklab.p0.damage.per.critical.max.p1", { p0: critical.amount, p1: critical.cap }));
  if (critical?.kind === "extra-dice") automatic.push(t("attacklab.roll.p0.extra.dice.if.the.attack.scores.a", { p0: critical.dice }));
  if (fixedBonus) automatic.push(t("attacklab.p0.damage.once.if.the.attack.scores.a.critical", { p0: fixedBonus }));
  if (weapon.rules.stripShields) automatic.push("Deactivates all target Shield Upgrades before damage");

  function changeWeapon(next: DamageWeapon) {
    setWeapon(next);
    setSetup(freshSetup());
  }

  return <section className="attack-lab-panel damage-configuration">
    {side && <h2>{t("attacklab.attack")} {localize(side)}</h2>}
    <div className="attack-lab-fields damage-selection">
      <label className="attack-lab-field">{t("attacklab.unit.or.tactics")}<select aria-label={localize(side ? t("attacklab.unit.or.tactics.p0", { p0: side }) : "Unit or Tactics")} value={unit.card.id} onChange={event => {
          const next = options.units.find(item => item.card.id === event.target.value)!;
          setUnit(next);
          changeWeapon(next.weapons[0]);
        }}>
          {(["unit", "tactics"] as const).map(kind => options.units.some(item => item.card.kind === kind) &&
            <optgroup key={kind} label={localize(kind === "unit" ? "Unit Cards" : "Tactics Cards")}>
              {options.units.filter(item => item.card.kind === kind).map(item =>
                <option key={item.card.id} value={item.card.id}>{item.card.name} · {item.card.code}</option>,
              )}
            </optgroup>,
          )}
        </select>
      </label>
      <label className="attack-lab-field">{t("attacklab.weapon")}<select aria-label={localize(side ? t("attacklab.weapon.p0", { p0: side }) : "Weapon")} value={weapon.name} onChange={event => {
          changeWeapon(unit.weapons.find(item => item.name === event.target.value)!);
        }}>
          {unit.weapons.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>
      </label>
    </div>
    <p className="attack-lab-note">{t("attacklab.strength")} {weapon.strength} {t("attacklab.range")} {localize(weapon.range.kind === "SP" ? "SP" : weapon.range.value)} · {weapon.timelineCost} {t("attacklab.tl")}</p>
    {!result && <p className="analysis-status" role="status">{t("attacklab.calculating.damage")}</p>}
    {result && (result.status === "calculated"
      ? <DamageChart result={result} mode={mode} threshold={threshold} missing={weapon.rules.missing} compare={compare} nested={Boolean(side)} />
      : <p className="analysis-status" role="alert">{localize(result.reason)}</p>)}
    <details className="attack-lab-hits">
      <summary>{t("attacklab.attack.modifiers")}{(setup.strengthUpgrades > 0 || setup.afterRoll !== "none" || setup.limiter || Object.values(setup.values).some(Boolean))
          && <small>{t("attacklab.custom.settings.applied")}</small>}
      </summary>
      <div className="attack-lab-fields damage-modifiers">
        <label className="attack-lab-field">{t("attacklab.strength.upgrades")}<input type="number" min={0} step={1} value={setup.strengthUpgrades}
            onChange={event => setSetup({ ...setup, strengthUpgrades: Number(event.target.value) })} />
        </label>
        {fields.map(field => <label className="attack-lab-field" key={field.id}>{localize(field.label)}
          {field.choices ? <select value={setup.values[field.id] ?? 0}
            onChange={event => setSetup({ ...setup, values: { ...setup.values, [field.id]: Number(event.target.value) } })}>
            {field.choices.map((choice, index) => <option value={index} key={choice}>{localize(choice)}</option>)}
          </select> : <input type="number" min={0} max={field.max} step={1} value={setup.values[field.id] ?? 0}
            onChange={event => setSetup({ ...setup, values: { ...setup.values, [field.id]: Number(event.target.value) } })} />}
        </label>)}
        {(permet || inspiring) && <label className="attack-lab-field">{t("attacklab.after.attack.roll")}<select value={setup.afterRoll} onChange={event => setSetup({
            ...setup, afterRoll: event.target.value as AfterRoll, inspiring: options.inspiring,
          })}>
            <option value="none">{t("attacklab.none")}</option>
            {permet && <option value="permetBurst">{t("attacklab.permet.burst.energy.1.turn.a.miss.or.ordinary")}</option>}
            {inspiring && <option value="inspiringPresence">{t("attacklab.inspiring.presence.reroll.up.to.3.misses")}</option>}
          </select>
          {inspiring && <small>{t("attacklab.declare.another.eligible.elite.mobile.suit.within.range.2")}</small>}
        </label>}
        {options.limiter && unit.card.kind === "unit" && <label className="attack-lab-option">
          <input type="checkbox" checked={Boolean(setup.limiter)} onChange={event => setSetup({
            ...setup, limiter: event.target.checked ? options.limiter : undefined,
          })} />
          <span>{t("attacklab.limiter.release.3.strength")}<small>{t("attacklab.declare.it.in.hand.with.a.tactics.play.available")}</small></span>
        </label>}
      </div>
      <p className="attack-lab-note">{t("attacklab.select.effects.whose.conditions.and.costs.are.met.the")}</p>
    </details>
    {tactical.length > 0 && <details className="attack-lab-hits">
      <summary>{t("attacklab.tactical.effects.outside.the.damage.chart")}</summary>
      <ul className="damage-tactical">{tactical.map(effect => <li key={effect}>{effect}</li>)}</ul>
    </details>}
    <details className="attack-lab-hits">
      <summary>{t("attacklab.calculation.assumptions")}</summary>
      <p className="attack-lab-note">{t("attacklab.core.rulebook.v1.2.uses.fair.independent.d10s.against")}</p>
      {automatic.length > 0 && <ul className="damage-tactical">{automatic.map(rule => <li key={rule}>{localize(rule)}</li>)}</ul>}
      {(weapon.range.kind === "SP" || weapon.rules.multiTarget) && <p className="attack-lab-note">
        {t("attacklab.an.area.attack.shares.its.roll.across.targets.the")}</p>}
    </details>
  </section>;
}

function DamageChart({ result, mode, threshold, missing, compare, nested }: {
  result: Calculated; mode: Mode; threshold: string; missing: readonly string[] | undefined; compare: boolean; nested: boolean;
}) {
  useLocale();
  const { modern } = useWorkspacePresentation();
  const heading = useId();
  const Title = nested ? "h3" : "h2";
  const distribution = result[mode] ?? result.net;
  const goal = Number(threshold);
  const validGoal = threshold !== "" && Number.isSafeInteger(goal) && goal >= 0;
  const above = validGoal ? distribution.rows.reduce((sum, row) => row.damage >= goal ? sum + row.count : sum, 0n) : 0n;
  const peak = Math.max(...distribution.rows.map(row => row.probability));
  const scale = compare ? 1 : ([0.05, 0.1, 0.25, 0.5, 1].find(value => value >= peak) ?? 1);
  const labelEvery = Math.max(1, Math.ceil((distribution.rows.length - 1) / 4));
  const summary = <dl className="attack-lab-stats damage-stats" aria-live="polite">
    <div><dt>{t("attacklab.average.damage")}</dt><dd>{localize(number.format(distribution.expected))}</dd></div>
    <div><dt>{t("attacklab.most.likely.damage")}</dt><dd>{localize(distribution.modes.join(", "))}</dd></div>
    <div><dt>{localize(validGoal ? t("attacklab.chance.of.p0.damage", { p0: goal }) : "Damage goal")}</dt>
      <dd>{localize(validGoal ? formatProbability(Number(above) / Number(result.totalOutcomes)) : "—")}</dd></div>
  </dl>;
  return <section className="damage-result" aria-labelledby={heading}>
    <div>
      <Title id={heading}>{localize(missing ? "Base damage distribution" : "Damage distribution")}</Title>
      <p className="attack-lab-note">{localize(modeNames[mode])} · {localize(missing ? "Partial model" : "Full modeled distribution")}</p>
    </div>
    {localize(modern && summary)}
    {missing && <details className="damage-partial">
      <summary>{t("attacklab.why.this.is.a.base.estimate")}</summary>
      <ul>{missing.map(item => <li key={item}>{localize(item)}</li>)}</ul>
    </details>}
    <div className="damage-plot" aria-hidden="true">
      <div className="damage-axis"><span>{localize(formatProbability(scale))}</span><span>{localize(formatProbability(scale / 2))}</span><span>0%</span></div>
      <div className="damage-columns">
        {distribution.rows.map((row, index) => {
          const last = distribution.rows.length - 1;
          const showLabel = index === last || (index % labelEvery === 0 && last - index >= labelEvery);
          return <div key={row.damage} className="damage-column" title={t("attacklab.p0.damage.p1", { p0: row.damage, p1: formatProbability(row.probability) })}>
            <span className={distribution.modes.includes(row.damage) ? "damage-column-peak" : ""}
              style={{ height: `${row.probability / scale * 100}%` }} />
            {showLabel && <small>{localize(row.damage)}</small>}
          </div>;
        })}
      </div>
      <div className="damage-axis-title">{t("attacklab.damage.per.attack")}</div>
    </div>
    <p className="attack-lab-note">{t("attacklab.possible.damage")} {distribution.minimum}–{distribution.maximum}.{localize(!modern && " Taller bars are more likely.")}</p>
    {localize(!modern && summary)}
    {modern && <details className="next-distribution">
      <summary>{t("attacklab.damage.by.probability")}</summary>
      <ul aria-label={localize(modeNames[mode])}>{distribution.rows.map(row => <li key={row.damage}>
        <span>{localize(row.damage)} {t("attacklab.damage")}</span>
        <span className="next-probability-track" aria-hidden="true">
          <span style={{ width: `${row.probability / scale * 100}%` }} />
        </span>
        <strong>{localize(formatProbability(row.probability))}</strong>
      </li>)}</ul>
    </details>}
    <details className="attack-lab-hits">
      <summary>{t("attacklab.exact.probabilities.and.advanced.stats")}</summary>
      <dl className="attack-lab-stats damage-stats">
        <div><dt>{t("attacklab.average.damage.per.tl")}</dt><dd>{localize(result.timelineCost > 0 ? number.format(distribution.expected / result.timelineCost) : "—")}</dd></div>
        <div><dt>{t("attacklab.chance.of.a.critical")}</dt><dd>{localize(formatProbability(result.criticalProbability))}</dd></div>
        {result.received && <div><dt>{t("attacklab.chance.to.defeat.target")}</dt><dd>{localize(formatProbability(result.defeatProbability))}</dd></div>}
      </dl>
      <p className="attack-lab-note damage-roll">{result.strength} {t("attacklab.starting.dice.accuracy")} {localize(result.accuracy)} · {localize(result.shields)} {t("attacklab.active.shields.at.damage")}</p>
      {!modern && <table className="attack-lab-distribution">
        <caption>{localize(missing ? "Base distribution · " : "")}{localize(modeNames[mode])}</caption>
        <thead><tr><th scope="col">{t("attacklab.damage.2")}</th><th scope="col">{t("attacklab.probability")}</th></tr></thead>
        <tbody>{distribution.rows.map(row => <tr key={row.damage}>
          <th scope="row">{localize(row.damage)}</th><td>{localize(formatProbability(row.probability))}</td>
        </tr>)}</tbody>
      </table>}
    </details>
  </section>;
}
