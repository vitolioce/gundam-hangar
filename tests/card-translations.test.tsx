import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cards, emptyFilters, filterCards } from '../src/domain/catalog';
import { createBuild, makeArchive } from '../src/domain/builds';
import { validateBuild } from '../src/domain/rules';
import { analyzeWeaponDamage, listDamageWeapons } from '../src/domain/intelligence/damage-analysis';
import { unitComponents } from '../src/data/unit-components';
import { setLocale } from '../src/i18n';
import { cardText, cardSectionText, cardComponentText, hasCardTranslation, italianCardTexts, translatedCardSearchText } from '../src/i18n/card-text';
import { cardTranslationIssues } from '../src/i18n/validate-card-text';
import { CardDetails } from '../src/components/Catalog';
import TacticsEffect from '../src/components/TacticsEffect';
import { tacticsEffectText } from '../src/components/tactics-effect-text';
import BuildSummary from '../src/components/BuildSummary';

const byCode = (code: string) => cards.find(card => card.code === code)!;
afterEach(() => setLocale('en', false));

describe('local card text translations', () => {
  it('covers every transcribed text on all 111 cards and all four components', () => {
    expect(cards).toHaveLength(111);
    expect(Object.keys(italianCardTexts.messages)).toHaveLength(190);
    expect(cardTranslationIssues(cards)).toEqual([]);
    for (const card of cards) {
      expect(hasCardTranslation(card, 'it')).toBe(true);
      expect(cardText(card, 'en').text).toBe(card.text);
      if (card.text) expect(cardText(card, 'it').translated).toBe(true);
      for (const section of card.sections ?? []) {
        expect(cardSectionText(card, section, 'en').text).toBe(section.text);
        if (section.text) expect(cardSectionText(card, section, 'it').translated).toBe(true);
      }
    }
    for (const [code, component] of Object.entries(unitComponents)) {
      expect(cardComponentText(byCode(code), component, 'it').translated).toBe(true);
      expect(cardComponentText(byCode(code), component, 'en').text).toBe(component.effect);
    }
  });
  it('preserves names, numerical values and rule tokens across the full catalog', () => {
    expect(cardTranslationIssues(cards)).toEqual([]);
    const damaged = structuredClone(italianCardTexts);
    const key = damaged.cards['EX02-T08'].text!;
    damaged.messages[key].translation = damaged.messages[key].translation.replace('[Forza +3]', '[Forza +8]');
    expect(cardTranslationIssues(cards, damaged)).toContain('Changed numeric values: EX02-T08/text');
    expect(cardTranslationIssues(cards, damaged)).toContain('Changed rule tokens: EX02-T08/text');
  });
  it('falls back to English when a source revision changes, a card is edited, or a translation is absent', () => {
    const card = byCode('EX02-T08');
    const revised = { ...card, text: card.text + '\nUpdated effect.' };
    expect(cardText(revised, 'it')).toMatchObject({ text: revised.text, translated: false });
    for (const copy of [{ ...card, locallyEdited: true }, { ...card, isDemo: true }, { ...card, code: 'future-card' },
      { ...card, source: { ...card.source, kind: 'personal' as const } }]) {
      expect(cardText(copy, 'it')).toMatchObject({ text: card.text, translated: false });
    }
    const key = italianCardTexts.cards[card.code!].text!;
    const original = italianCardTexts.messages[key];
    delete italianCardTexts.messages[key];
    try { expect(cardText(card, 'it')).toMatchObject({ text: card.text, translated: false }); }
    finally { italianCardTexts.messages[key] = original; }
    const unit = byCode('EX02-U03'), section = unit.sections![0];
    expect(cardSectionText(unit, { ...section, text: 'Revised section.' }, 'it').translated).toBe(false);
  });
  it('switches tactics text and cleans empty critical lines in both languages', () => {
    const card = byCode('EX02-T08');
    const english = renderToStaticMarkup(<TacticsEffect card={card} />);
    expect(english).toContain('The attacker gains');
    setLocale('it', false);
    const translated = renderToStaticMarkup(<TacticsEffect card={card} />);
    expect(translated).toContain('L’attaccante ottiene [Forza +3]');
    expect(translated).toContain('Traduzione non ufficiale');
    expect(translated).not.toContain('Critico -');
    expect(tacticsEffectText('Effetto.\nCritico -')).toBe('Effetto.');
    expect(tacticsEffectText('Effect.\nCritical -')).toBe('Effect.');
  });
  it('shows translated unit abilities and offers the English original without altering names or art', () => {
    setLocale('it', false);
    const unit = byCode('EX02-U03');
    const markup = renderToStaticMarkup(<CardDetails card={unit} onClose={() => {}} catalog={cards} />);
    expect(markup).toContain('Effetto Schiera o riposiziona');
    expect(markup).toContain('Shackle Claw');
    expect(markup).toContain('Leggi l’originale inglese');
    expect(markup).toContain('lang="en"');
    expect(markup).toContain('Effect Deploy or reposition');
    expect(markup).toContain(unit.images![0].src);
  });
  it('renders translated saved-deck summaries and keeps English values and originals available', () => {
    setLocale('it', false);
    const unit = byCode('EX02-U01'), tactic = byCode('EX02-T08');
    const squad = { ...createBuild('squad'), entries: [{ cardId: unit.id, quantity: 1 }] };
    const deck = { ...createBuild('deck'), squadId: squad.id, entries: [{ cardId: tactic.id, quantity: 1 }] };
    const markup = renderToStaticMarkup(<BuildSummary build={deck} builds={[squad, deck]} cards={cards} onBack={() => {}} onOpen={() => {}} onEdit={() => {}} onDetails={() => {}} />);
    expect(markup).toContain('L’attaccante ottiene [Forza +3]');
    expect(markup).toContain(tactic.name);
  });
  it('searches Italian and English text without changing saved filters or canonical card records', () => {
    const before = JSON.stringify(cards), card = byCode('EX02-T08');
    const filters = { ...emptyFilters, query: 'attaccante ottiene' };
    expect(filterCards([card], filters)).toEqual([]);
    setLocale('it', false);
    expect(filterCards([card], filters, cards, translatedCardSearchText)).toEqual([card]);
    expect(filterCards([card], { ...filters, query: 'attacker gains' }, cards, translatedCardSearchText)).toEqual([card]);
    expect(filters.query).toBe('attaccante ottiene'); expect(JSON.stringify(cards)).toBe(before);
  });
  it('keeps archive data, legality and attack probabilities independent of displayed card language', async () => {
    const unit = byCode('ST01-U04');
    const squad = { ...createBuild('squad'), entries: [{ cardId: unit.id, quantity: 1 }] };
    const archive = JSON.stringify(makeArchive([squad]));
    const checks = validateBuild(squad, cards).map(({ code, severity }) => ({ code, severity }));
    const weapon = (await listDamageWeapons(unit))[0];
    const target = { accuracy: 0, activeShields: 0 };
    const setup = { strengthUpgrades: 0, values: {}, afterRoll: 'none' as const };
    const english = await analyzeWeaponDamage(unit, weapon.name, target, setup);
    setLocale('it', false);
    for (const card of cards) { cardText(card); card.sections?.forEach(section => cardSectionText(card, section)); }
    expect(JSON.stringify(makeArchive([squad]))).toBe(archive);
    expect(validateBuild(squad, cards).map(({ code, severity }) => ({ code, severity }))).toEqual(checks);
    expect(await analyzeWeaponDamage(unit, weapon.name, target, setup)).toEqual(english);
  });
});
