import { useEffect, useId, useState } from "react";
import type { View } from "../domain/navigation";
import type { Card } from "../domain/schemas";
import {
  analyzeWeaponDamage, damageModifierFields, damageOptionCards, listDamageWeapons,
  type AfterRoll, type DamageSetup, type DamageWeapon,
} from "../domain/intelligence/damage-analysis";
import AnalysisHeading from "./AnalysisHeading";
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

export default function AttackLab({ cards, navigate }: { cards: readonly Card[]; navigate: (view: View) => void }) {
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
    <AnalysisHeading view="attackLab" navigate={navigate} />
    <p className="page-intro">Choose an attack to see its likely damage and the chance of reaching your damage goal.</p>
    {!current && <p className="analysis-status" role="status">Checking the attack catalog…</p>}
    {current && !current.options && <p className="analysis-status" role="alert">Card verification is unavailable. Open HANGAR over HTTPS or on localhost.</p>}
    {current?.options && (current.options.units.length
      ? <DamageWorkspace options={current.options} />
      : <p className="analysis-status" role="status">No verified official attack profiles are available in this catalog.</p>)}
  </section>;
}

function DamageWorkspace({ options }: { options: Options }) {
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
    <div className="damage-toolbar">
      <label className="attack-lab-field">Damage shown
        <select value={mode} onChange={event => setView(event.target.value as Mode)}>
          <option value="gross">{modeNames.gross}</option>
          <option value="net">{modeNames.net}</option>
          <option value="received" disabled={!hp}>{modeNames.received}</option>
        </select>
      </label>
      <label className="attack-lab-option damage-compare">
        <input type="checkbox" checked={compare} onChange={event => {
          setCompare(event.target.checked);
          if (event.target.checked) setCompared(true);
        }} />
        Compare A/B
      </label>
    </div>
    {compare && <p className="damage-comparison-note" role="status">A and B share target settings and use the same probability scale.</p>}
    <details className="attack-lab-panel damage-settings">
      <summary>Target settings
        <small>{shields || "—"} Shields · {hp ? `${hp} target HP` : "No HP cap"} · Accuracy modifier {accuracy || "—"}</small>
      </summary>
      <div className="attack-lab-fields">
        <label className="attack-lab-field">Accuracy modifier
          <input type="number" step={1} value={accuracy} onChange={event => setAccuracy(event.target.value)} />
        </label>
        <label className="attack-lab-field">Active Shields
          <input type="number" min={0} step={1} value={shields} onChange={event => setShields(event.target.value)} />
        </label>
        <label className="attack-lab-field">Target HP (optional)
          <input type="number" min={1} step={1} placeholder="No HP cap" value={hp} onChange={event => setHp(event.target.value)} />
        </label>
        <label className="attack-lab-field">Damage goal
          <input type="number" min={0} step={1} value={threshold} onChange={event => setThreshold(event.target.value)} />
        </label>
      </div>
      <p className="attack-lab-note">Gross damage is before Shields. Actual HP lost is capped at target HP. Enter target HP to enable that view and see the chance of defeat.</p>
    </details>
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
  if (weapon.accuracy) automatic.push(`Printed Accuracy ${weapon.accuracy > 0 ? "+" : ""}${weapon.accuracy}`);
  if (weapon.rules.criticalFrom) automatic.push(`Natural ${weapon.rules.criticalFrom}–10 are criticals`);
  if (critical?.kind === "per-critical") automatic.push(`+${critical.amount} damage per critical, max +${critical.cap}`);
  if (critical?.kind === "extra-dice") automatic.push(`Roll ${critical.dice} extra dice if the attack scores a critical`);
  if (fixedBonus) automatic.push(`+${fixedBonus} damage once if the attack scores a critical`);
  if (weapon.rules.stripShields) automatic.push("Deactivates all target Shield Upgrades before damage");

  function changeWeapon(next: DamageWeapon) {
    setWeapon(next);
    setSetup(freshSetup());
  }

  return <section className="attack-lab-panel damage-configuration">
    {side && <h2>Attack {side}</h2>}
    <div className="attack-lab-fields damage-selection">
      <label className="attack-lab-field">Unit or Tactics
        <select aria-label={side ? `Unit or Tactics ${side}` : "Unit or Tactics"} value={unit.card.id} onChange={event => {
          const next = options.units.find(item => item.card.id === event.target.value)!;
          setUnit(next);
          changeWeapon(next.weapons[0]);
        }}>
          {(["unit", "tactics"] as const).map(kind => options.units.some(item => item.card.kind === kind) &&
            <optgroup key={kind} label={kind === "unit" ? "Unit Cards" : "Tactics Cards"}>
              {options.units.filter(item => item.card.kind === kind).map(item =>
                <option key={item.card.id} value={item.card.id}>{item.card.name} · {item.card.code}</option>,
              )}
            </optgroup>,
          )}
        </select>
      </label>
      <label className="attack-lab-field">Weapon
        <select aria-label={side ? `Weapon ${side}` : "Weapon"} value={weapon.name} onChange={event => {
          changeWeapon(unit.weapons.find(item => item.name === event.target.value)!);
        }}>
          {unit.weapons.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select>
      </label>
    </div>
    <p className="attack-lab-note">Strength {weapon.strength} · Range {weapon.range.kind === "SP" ? "SP" : weapon.range.value} · {weapon.timelineCost} TL</p>
    {!result && <p className="analysis-status" role="status">Calculating damage…</p>}
    {result && (result.status === "calculated"
      ? <DamageChart result={result} mode={mode} threshold={threshold} missing={weapon.rules.missing} compare={compare} nested={Boolean(side)} />
      : <p className="analysis-status" role="alert">{result.reason}</p>)}
    <details className="attack-lab-hits">
      <summary>Attack modifiers
        {(setup.strengthUpgrades > 0 || setup.afterRoll !== "none" || setup.limiter || Object.values(setup.values).some(Boolean))
          && <small>Custom settings applied</small>}
      </summary>
      <div className="attack-lab-fields damage-modifiers">
        <label className="attack-lab-field">Strength Upgrades
          <input type="number" min={0} step={1} value={setup.strengthUpgrades}
            onChange={event => setSetup({ ...setup, strengthUpgrades: Number(event.target.value) })} />
        </label>
        {fields.map(field => <label className="attack-lab-field" key={field.id}>{field.label}
          {field.choices ? <select value={setup.values[field.id] ?? 0}
            onChange={event => setSetup({ ...setup, values: { ...setup.values, [field.id]: Number(event.target.value) } })}>
            {field.choices.map((choice, index) => <option value={index} key={choice}>{choice}</option>)}
          </select> : <input type="number" min={0} max={field.max} step={1} value={setup.values[field.id] ?? 0}
            onChange={event => setSetup({ ...setup, values: { ...setup.values, [field.id]: Number(event.target.value) } })} />}
        </label>)}
        {(permet || inspiring) && <label className="attack-lab-field">After Attack Roll
          <select value={setup.afterRoll} onChange={event => setSetup({
            ...setup, afterRoll: event.target.value as AfterRoll, inspiring: options.inspiring,
          })}>
            <option value="none">None</option>
            {permet && <option value="permetBurst">Permet Burst (Energy 1) · turn a miss or ordinary hit into a critical</option>}
            {inspiring && <option value="inspiringPresence">Inspiring Presence · reroll up to 3 misses</option>}
          </select>
          {inspiring && <small>Declare another eligible Elite Mobile Suit within Range 2 of the attacker, with line of sight when required.</small>}
        </label>}
        {options.limiter && unit.card.kind === "unit" && <label className="attack-lab-option">
          <input type="checkbox" checked={Boolean(setup.limiter)} onChange={event => setSetup({
            ...setup, limiter: event.target.checked ? options.limiter : undefined,
          })} />
          <span>Limiter Release (+3 Strength)<small>Declare it in hand with a Tactics play available.</small></span>
        </label>}
      </div>
      <p className="attack-lab-note">Select effects whose conditions and costs are met. The after-roll selector uses one effect per calculation. Pre-existing Fracture and other unlisted effects are outside the model.</p>
    </details>
    {tactical.length > 0 && <details className="attack-lab-hits">
      <summary>Tactical effects outside the damage chart</summary>
      <ul className="damage-tactical">{tactical.map(effect => <li key={effect}>{effect}</li>)}</ul>
    </details>}
    <details className="attack-lab-hits">
      <summary>Calculation assumptions</summary>
      <p className="attack-lab-note">Core Rulebook v1.2. Uses fair, independent d10s against one eligible target.</p>
      {automatic.length > 0 && <ul className="damage-tactical">{automatic.map(rule => <li key={rule}>{rule}</li>)}</ul>}
      {(weapon.range.kind === "SP" || weapon.rules.multiTarget) && <p className="attack-lab-note">
        An area attack shares its roll across targets. The chart shows damage per eligible target. Geometry and combined area damage are outside this calculation.
      </p>}
    </details>
  </section>;
}

function DamageChart({ result, mode, threshold, missing, compare, nested }: {
  result: Calculated; mode: Mode; threshold: string; missing: readonly string[] | undefined; compare: boolean; nested: boolean;
}) {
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
    <div><dt>Average damage</dt><dd>{number.format(distribution.expected)}</dd></div>
    <div><dt>Most likely damage</dt><dd>{distribution.modes.join(", ")}</dd></div>
    <div><dt>{validGoal ? `Chance of ${goal}+ damage` : "Damage goal"}</dt>
      <dd>{validGoal ? formatProbability(Number(above) / Number(result.totalOutcomes)) : "—"}</dd></div>
  </dl>;
  return <section className="damage-result" aria-labelledby={heading}>
    <div>
      <Title id={heading}>{missing ? "Base damage distribution" : "Damage distribution"}</Title>
      <p className="attack-lab-note">{modeNames[mode]} · {missing ? "Partial model" : "Full modeled distribution"}</p>
    </div>
    {modern && summary}
    {missing && <details className="damage-partial">
      <summary>Why this is a base estimate</summary>
      <ul>{missing.map(item => <li key={item}>{item}</li>)}</ul>
    </details>}
    <div className="damage-plot" aria-hidden="true">
      <div className="damage-axis"><span>{formatProbability(scale)}</span><span>{formatProbability(scale / 2)}</span><span>0%</span></div>
      <div className="damage-columns">
        {distribution.rows.map((row, index) => {
          const last = distribution.rows.length - 1;
          const showLabel = index === last || (index % labelEvery === 0 && last - index >= labelEvery);
          return <div key={row.damage} className="damage-column" title={`${row.damage} damage · ${formatProbability(row.probability)}`}>
            <span className={distribution.modes.includes(row.damage) ? "damage-column-peak" : ""}
              style={{ height: `${row.probability / scale * 100}%` }} />
            {showLabel && <small>{row.damage}</small>}
          </div>;
        })}
      </div>
      <div className="damage-axis-title">Damage per attack</div>
    </div>
    <p className="attack-lab-note">Possible damage {distribution.minimum}–{distribution.maximum}.{!modern && " Taller bars are more likely."}</p>
    {!modern && summary}
    {modern && <details className="next-distribution">
      <summary>Damage by probability</summary>
      <ul aria-label={modeNames[mode]}>{distribution.rows.map(row => <li key={row.damage}>
        <span>{row.damage} damage</span>
        <span className="next-probability-track" aria-hidden="true">
          <span style={{ width: `${row.probability / scale * 100}%` }} />
        </span>
        <strong>{formatProbability(row.probability)}</strong>
      </li>)}</ul>
    </details>}
    <details className="attack-lab-hits">
      <summary>Exact probabilities and advanced stats</summary>
      <dl className="attack-lab-stats damage-stats">
        <div><dt>Average damage per TL</dt><dd>{result.timelineCost > 0 ? number.format(distribution.expected / result.timelineCost) : "—"}</dd></div>
        <div><dt>Chance of a critical</dt><dd>{formatProbability(result.criticalProbability)}</dd></div>
        {result.received && <div><dt>Chance to defeat target</dt><dd>{formatProbability(result.defeatProbability)}</dd></div>}
      </dl>
      <p className="attack-lab-note damage-roll">{result.strength} starting dice · Accuracy {result.accuracy} · {result.shields} active Shields at damage</p>
      {!modern && <table className="attack-lab-distribution">
        <caption>{missing ? "Base distribution · " : ""}{modeNames[mode]}</caption>
        <thead><tr><th scope="col">Damage</th><th scope="col">Probability</th></tr></thead>
        <tbody>{distribution.rows.map(row => <tr key={row.damage}>
          <th scope="row">{row.damage}</th><td>{formatProbability(row.probability)}</td>
        </tr>)}</tbody>
      </table>}
    </details>
  </section>;
}
