import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createBuild, makeArchive, parseArchive } from '../src/domain/builds';
import { cards } from '../src/domain/catalog';
import { validateBuild } from '../src/domain/rules';
import { squadExportData, squadExportText } from '../src/domain/squad-export';
import { analyzeSquadWeakness, loadWeaknessProfiles } from '../src/domain/intelligence/squad-weakness';
import { verifiedSynergyCatalog, findSynergies } from '../src/domain/intelligence/synergies';
import { analyzeWeaponDamage, listDamageWeapons } from '../src/domain/intelligence/damage-analysis';
import { dictionaries, getLocale, initializeLocale, label, localeStorageKey, normalizeLocale, readLocale, renderMessage, setLocale, subscribe, translate, type TranslationKey } from '../src/i18n';
import { en } from '../src/i18n/en';
import { it as italian } from '../src/i18n/it';
import { translationIssues } from '../src/i18n/validate';
import LanguageSwitcher from '../src/components/LanguageSwitcher';
import Builder from '../src/components/Builder';
import TacticsEffect from '../src/components/TacticsEffect';
import { localizeNotice } from '../src/i18n/legacy';
import { CardDetails } from '../src/components/Catalog';

const card = cards.find(item => item.code === 'ST01-U04')!;
const squad = { ...createBuild('squad'), name: 'Personal squad', notes: 'Unsaved idea', entries: [{ cardId: card.id, quantity: 1 }] };
afterEach(() => { vi.unstubAllGlobals(); setLocale('en', false); });

describe('EN/IT localization', () => {
  it('defaults to English for first visits, invalid preferences and inaccessible storage', () => {
    expect(getLocale()).toBe('en');
    for (const value of [null, undefined, 'fr', 'IT', '__proto__', 'system']) {
      expect(normalizeLocale(value)).toBe('en');
      expect(readLocale({ getItem: () => value as string | null })).toBe('en');
    }
    expect(readLocale({ getItem: () => { throw Error('blocked'); } })).toBe('en');
    expect(readLocale({ getItem: () => 'it' })).toBe('it');
  });
  it('persists only the locale, restores a later visit and updates HTML language and subscribers', () => {
    const memory = new Map<string, string>();
    const localStorage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); } };
    const root = { lang: 'en', removeAttribute: vi.fn() };
    const windowMock = Object.assign(new EventTarget(), { localStorage });
    vi.stubGlobal('window', windowMock); vi.stubGlobal('document', { documentElement: root });
    const notify = vi.fn(); const unsubscribe = subscribe(notify);
    setLocale('it');
    expect(memory.get(localeStorageKey)).toBe('it'); expect(memory.size).toBe(1);
    expect(root.lang).toBe('it'); expect(notify).toHaveBeenCalledOnce();
    setLocale('en', false);
    const cleanup = initializeLocale();
    expect(getLocale()).toBe('it'); expect(root.lang).toBe('it');
    setLocale('en'); expect(memory.get(localeStorageKey)).toBe('en');
    cleanup(); unsubscribe();
  });
  it('keeps current-page switching available when writing storage fails', () => {
    vi.stubGlobal('window', { localStorage: { setItem: () => { throw Error('blocked'); } } });
    expect(() => setLocale('it')).not.toThrow(); expect(getLocale()).toBe('it');
  });
  it('falls back to the English message without exposing a missing key', () => {
    const key: TranslationKey = 'builder.save.squad';
    const previous = dictionaries.it[key]; delete dictionaries.it[key];
    try { expect(translate('it', key)).toBe(en[key]); } finally { dictionaries.it[key] = previous; }
    expect(translate('it', '__proto__' as TranslationKey)).toBe('');
    expect(translate('it', 'missing.key' as TranslationKey)).toBe('');
  });
  it('checks key coverage, empty translations and parameter parity', () => {
    expect(translationIssues(en, italian)).toEqual([]);
    expect(translationIssues({ sample: 'Hello {name}' }, { sample: 'Ciao {other}', extra: '' })).toHaveLength(2);
    expect(translationIssues({ sample: 'Hello' }, { sample: ' ' })).toHaveLength(1);
  });
  it('changes Builder labels without changing its IDs, quantities, names, notes or archive format', () => {
    const before = JSON.stringify(makeArchive([squad]));
    const issues = validateBuild(squad, cards).map(({ severity, code }) => ({ severity, code }));
    const props = { kind: 'squad' as const, cards, builds: [squad], build: squad,
      onChange: () => true, onCreate: () => {}, onOpen: () => {}, onGuide: () => {}, onDetails: () => {}, onSave: () => true };
    const english = renderToStaticMarkup(<Builder {...props} />);
    setLocale('it', false);
    const translated = renderToStaticMarkup(<Builder {...props} />);
    expect(english).toContain('Save squad'); expect(translated).toContain('Salva squadra');
    expect(translated).toContain(card.name.replaceAll("'", '&#x27;'));
    expect(translated).toContain('Unsaved idea');
    expect(JSON.stringify(makeArchive([squad]))).toBe(before);
    expect(parseArchive(before).builds[0].entries).toEqual(squad.entries);
    expect(validateBuild(squad, cards).map(({ severity, code }) => ({ severity, code })))
      .toEqual(issues);
  });
  it('localizes exports while retaining official names, card codes and user-authored names', () => {
    setLocale('it', false);
    const text = squadExportText(squadExportData(squad, undefined, cards));
    expect(text).toContain('Squadra: Personal squad'); expect(text).toContain('1 / 3 unità');
    expect(text).toContain(card.name); expect(text).toContain('ST01-U04');
    expect(text).toContain('Generato con Gundam Hangar');
  });
  it('presents historical match logs in either language without rewriting stored messages', () => {
    const original = 'You: Char’s Zaku II activates; deploy if in Reserve and reactivate Shields.';
    const translated = localizeNotice(original, 'it');
    expect(translated).toBe('Tu: Char’s Zaku II si attiva; schiera se in Reserve e riattiva gli Shields.');
    expect(localizeNotice(translated, 'en')).toBe(original);
    expect(localizeNotice('Squad saved.', 'it')).toBe('Squad saved.');
  });
  it('keeps printed effects untouched and provides a keyboard-operable language selector', () => {
    setLocale('it', false);
    const effect = 'Attack: Before Attack Roll. Gain a Strength Upgrade.';
    expect(renderToStaticMarkup(<TacticsEffect text={effect} />)).toContain(effect);
    const selector = renderToStaticMarkup(<LanguageSwitcher />);
    expect(selector).toContain('type="button"'); expect(selector).toContain('lang="it"');
    expect(selector).toContain('aria-label="Italiano"'); expect(selector).toContain('aria-pressed=');
  });
  it('keeps official field values and effects outside the application-label resolver', () => {
    setLocale('it', false);
    const tactic = cards.find(item => item.kind === 'tactics')!;
    // Deliberately collide with known UI labels to catch accidental card translation.
    const html = renderToStaticMarkup(<CardDetails card={{ ...tactic, name: 'Attack', text: 'No units selected.', metadata: { ...tactic.metadata, Type: 'Attack' } }} onClose={() => {}} />);
    expect(html).toContain('>Attack</h2>');
    expect(html).toContain('class="card-type-label">Attack</span>');
    expect(html).toContain('>No units selected.</p>');
    expect(html).not.toContain('Nessuna unità selezionata.');
  });
  it('retains structured weakness explanations so an existing report can switch language', async () => {
    const verified = await verifiedSynergyCatalog(cards);
    const profiles = await loadWeaknessProfiles(verified);
    const shortSquad = { ...squad, entries: [{ cardId: cards.find(item => item.code === 'EX01-U02')!.id, quantity: 3 }] };
    const report = await analyzeSquadWeakness({ squad: shortSquad, builds: [shortSquad], catalog: cards, verified, profiles });
    const observation = report.observations.find(item => item.id === 'short-reach')!;
    const action = observation.actions[0];
    expect(report.messages[action]).toHaveProperty('key');
    const translated = renderMessage('it', report.messages[action]);
    expect(translated).toContain('Prova un');
    expect(translated).not.toContain('Try one');
    expect(renderMessage('en', report.messages[action])).toBe(action);
    expect(report.known).toBe(3); expect(report.total).toBe(3);
    expect(label(observation.title, 'it')).toBe('Le armi numeriche raggiungono al massimo due esagoni');
  });
  it('does not change damage probabilities, synergy IDs or legal choices with the locale', async () => {
    const weapons = await listDamageWeapons(card);
    const target = { accuracy: 0, activeShields: 0 };
    const setup = { strengthUpgrades: 0, values: {}, afterRoll: 'none' as const };
    const english = await analyzeWeaponDamage(card, weapons[0].name, target, setup);
    const verified = await verifiedSynergyCatalog(cards);
    const ids = findSynergies({ squad, catalog: cards, verified }).matches.map(match => match.relationship.id);
    setLocale('it', false);
    expect(await analyzeWeaponDamage(card, weapons[0].name, target, setup)).toEqual(english);
    expect(findSynergies({ squad, catalog: cards, verified }).matches.map(match => match.relationship.id)).toEqual(ids);
  });
});
