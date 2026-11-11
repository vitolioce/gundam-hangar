import { useEffect, useState } from "react";
import type { Card } from "../domain/schemas";
import {
  analyzeWeaponDamage, damageModifierFields, damageOptionCards, listDamageWeapons,
  type AfterRoll, type DamageSetup, type DamageWeapon,
} from "../domain/intelligence/damage-analysis";
import { SectionHeading } from "./ui";
import "../styles/attack-lab.css";

async function loadOptions(cards: readonly Card[]) {
  const [units, options] = await Promise.all([
    Promise.all(cards.filter(card => card.kind === "unit").map(async card => ({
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
  return <section className="attack-lab">
    <SectionHeading eyebrow="Core Rulebook v1.2" title="Attack Lab" />
    <p className="page-intro">See the exact damage distribution of a single attack. Compare another setup to weigh damage against Timeline cost.</p>
    {!current && <p role="status">Checking the attack catalog…</p>}
    {current && !current.options && <p role="alert">Card verification is unavailable. Open HANGAR over HTTPS or on localhost.</p>}
    {current?.options && (current.options.units.length
      ? <DamageWorkspace options={current.options} />
      : <p role="status">No verified official unit profiles are available in this catalog.</p>)}
  </section>;
}

function DamageWorkspace({ options }: { options: Options }) {
  const [accuracy, setAccuracy] = useState("0");
  const [shields, setShields] = useState("0");
  const [hp, setHp] = useState("");
  const [threshold, setThreshold] = useState("5");
  const [view, setView] = useState<Mode>("net");
  const [compare, setCompare] = useState(false);
  const weapons = options.units.flatMap(unit => unit.weapons);
  const mode = view === "received" && !hp ? "net" : view;
  const context = { accuracy, shields, hp, threshold, mode };
  return <>
    <div className="damage-toolbar">
      <p className="attack-lab-note">{weapons.length} unit weapons available · {weapons.filter(weapon => weapon.rules.missing).length} with a partial damage model.</p>
      <label className="attack-lab-option damage-compare">
        <input type="checkbox" checked={compare} onChange={event => setCompare(event.target.checked)} />
        Compare two setups
      </label>
    </div>
    <details className="attack-lab-panel damage-settings">
      <summary>Scenario &amp; damage view
        <small>Accuracy {accuracy || "—"} · {shields || "—"} Shields · {hp ? `${hp} target HP` : "No HP cap"}</small>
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
        <label className="attack-lab-field damage-view">Damage to show
          <select value={mode} onChange={event => setView(event.target.value as Mode)}>
            <option value="gross">{modeNames.gross}</option>
            <option value="net">{modeNames.net}</option>
            <option value="received" disabled={!hp}>{modeNames.received}</option>
          </select>
        </label>
        <label className="attack-lab-field">At least this much damage
          <input type="number" min={0} step={1} value={threshold} onChange={event => setThreshold(event.target.value)} />
        </label>
      </div>
      <p className="attack-lab-note">One eligible target and fair, independent d10s. Gross damage is before Shields. Actual HP lost is capped at target HP. Damage per TL uses the selected distribution.</p>
    </details>
    <div className={compare ? "attack-lab-pair damage-configurations" : "damage-configurations"}>
      <DamageConfiguration key="A" options={options} context={context} side={compare ? "A" : undefined} />
      {compare && <DamageConfiguration key="B" options={options} context={context} side="B" />}
    </div>
  </>;
}

type Context = { accuracy: string; shields: string; hp: string; threshold: string; mode: Mode };
const freshSetup = (): DamageSetup => ({ strengthUpgrades: 0, afterRoll: "none", values: {} });

function DamageConfiguration({ options, context, side }: { options: Options; context: Context; side?: "A" | "B" }) {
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
      <label className="attack-lab-field">Unit
        <select aria-label={side ? `Unit ${side}` : "Unit"} value={unit.card.id} onChange={event => {
          const next = options.units.find(item => item.card.id === event.target.value)!;
          setUnit(next);
          changeWeapon(next.weapons[0]);
        }}>
          {options.units.map(item => <option key={item.card.id} value={item.card.id}>{item.card.name}</option>)}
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
    {automatic.length > 0 && <p className="attack-lab-note">Included · {automatic.join(" · ")}</p>}
    {(weapon.range.kind === "SP" || weapon.rules.multiTarget) && <p className="attack-lab-note">
      Damage per eligible target. An area attack shares its roll across targets. Geometry and total damage across the area are outside this calculation.
    </p>}
    {weapon.rules.missing && <div className="damage-partial" role="note">
      <strong>Base damage distribution</strong>
      <ul>{weapon.rules.missing.map(item => <li key={item}>{item}</li>)}</ul>
    </div>}
    {fields.length > 0 && <p className="attack-lab-note">Conditional bonuses use the values under Direct damage modifiers.</p>}
    {!result && <p role="status">Calculating damage…</p>}
    {result && (result.status === "calculated"
      ? <DamageChart result={result} mode={mode} threshold={threshold} partial={Boolean(weapon.rules.missing)} />
      : <p role="alert">{result.reason}</p>)}
    <details className="attack-lab-hits">
      <summary>Direct damage modifiers</summary>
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
        {options.limiter && <label className="attack-lab-option">
          <input type="checkbox" checked={Boolean(setup.limiter)} onChange={event => setSetup({
            ...setup, limiter: event.target.checked ? options.limiter : undefined,
          })} />
          <span>Limiter Release (+3 Strength)<small>Declare it in hand with a Tactics play available.</small></span>
        </label>}
      </div>
      <p className="attack-lab-note">Select effects whose conditions and costs are met. The after-roll selector uses one effect per calculation. Pre-existing Fracture and other unlisted effects are outside the model.</p>
    </details>
    {tactical.length > 0 && <details className="attack-lab-hits">
      <summary>Tactical effects</summary>
      <ul className="damage-tactical">{tactical.map(effect => <li key={effect}>{effect}</li>)}</ul>
    </details>}
  </section>;
}

function DamageChart({ result, mode, threshold, partial }: {
  result: Calculated; mode: Mode; threshold: string; partial: boolean;
}) {
  const distribution = result[mode] ?? result.net;
  const goal = Number(threshold);
  const validGoal = threshold !== "" && Number.isSafeInteger(goal) && goal >= 0;
  const above = validGoal ? distribution.rows.reduce((sum, row) => row.damage >= goal ? sum + row.count : sum, 0n) : 0n;
  return <>
    <dl className="attack-lab-stats damage-stats" aria-live="polite">
      <div><dt>{partial ? "Base expected damage" : "Expected damage"}</dt><dd>{number.format(distribution.expected)}</dd></div>
      <div><dt>Possible damage</dt><dd>{distribution.minimum}–{distribution.maximum}</dd></div>
      <div><dt>Most likely</dt><dd>{distribution.modes.join(", ")}</dd></div>
      <div><dt>{validGoal ? `At least ${goal} damage` : "Damage threshold"}</dt>
        <dd>{validGoal ? formatProbability(Number(above) / Number(result.totalOutcomes)) : "—"}</dd></div>
      <div><dt>Expected damage / TL</dt><dd>{result.timelineCost > 0 ? number.format(distribution.expected / result.timelineCost) : "—"}</dd></div>
      <div><dt>At least one critical</dt><dd>{formatProbability(result.criticalProbability)}</dd></div>
    </dl>
    <table className="attack-lab-distribution">
      <caption>{partial ? "Base distribution · " : ""}{modeNames[mode]}</caption>
      <thead><tr><th scope="col">Damage</th><th scope="col">Probability</th></tr></thead>
      <tbody>{distribution.rows.map(row => <tr key={row.damage}>
        <th scope="row">{row.damage}</th>
        <td><span className="attack-lab-bar" aria-hidden="true"><span style={{ width: `${row.probability * 100}%` }} /></span>
          <span>{formatProbability(row.probability)}</span></td>
      </tr>)}</tbody>
    </table>
    <p className="attack-lab-note">{result.strength} starting dice · Accuracy {result.accuracy} · {result.shields} active Shields at damage
      {result.received && ` · ${partial ? "Base defeat probability" : "Defeat probability"} ${formatProbability(result.defeatProbability)}`}
    </p>
  </>;
}
