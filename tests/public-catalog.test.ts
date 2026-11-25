import { describe, expect, it } from 'vitest';
import units from '../src/data/units.json';
import tactics from '../src/data/tactics.json';
import printed from '../src/data/intelligence/printed.json';
import italian from '../src/i18n/cards/it.json';
import deployment from '../vercel.json';
import { publicCatalog, catalogResponse } from '../src/lib/public-catalog';

describe('public catalog API contract', () => {
  for (const [route, catalog] of [['unit-cards', units], ['tactics-cards', tactics]] as const) {
    it(`${route} preserves every original field and record, with verified printed data`, async () => {
      const response = catalogResponse(catalog);
      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response.headers.has('Set-Cookie')).toBe(false);
      const data = await response.json();
      expect(data.cards).toHaveLength(catalog.cards.length);
      const original = {
        ...data,
        cards: data.cards.map(({ translations, printed, components, ...card }: Record<string, unknown>) => card),
      };
      expect(original).toEqual(catalog);
      for (const card of data.cards) {
        expect(card.printed).toEqual(printed.cards.find(record => record.code === card.code));
      }
      // Prerendered Response headers are not persisted: Vercel must set them explicitly.
      const rule = deployment.headers.find(rule => new RegExp(`^${rule.source}$`).test(`/api/${route}`));
      expect(rule?.headers).toEqual(expect.arrayContaining([
        { key: 'Content-Type', value: 'application/json; charset=utf-8' },
        { key: 'Access-Control-Allow-Origin', value: '*' },
        { key: 'Access-Control-Allow-Methods', value: 'GET, HEAD, OPTIONS' },
      ]));
    });
  }

  it('exports actual Italian texts, including sections and associated components', () => {
    const result = publicCatalog(units);
    const unit = result.cards.find(card => card.code === 'EX02-U03')!;
    expect(unit.translations.it.sections).toHaveLength(unit.sections!.length);
    expect(unit.translations.it.sections[0]).toMatchObject({
      source: unit.sections![0].text,
      translation: italian.messages['EX02-U03.section.attack.shackle-claw'].translation,
    });
    expect(unit.components[0].translations.it?.source).toBe(unit.components[0].effect);
    const tactic = publicCatalog(tactics).cards.find(card => card.code === 'EX02-T08')!;
    expect(tactic.translations.it.text?.source).toBe(tactic.text);
    expect(tactic.translations.it.text?.translation).toBeTruthy();
  });

  it('does not attach a translation to a changed English source', () => {
    const source = tactics.cards.find(card => card.code === 'EX02-T08')!;
    const result = publicCatalog({ cards: [{ ...source, text: 'Updated rules.' }] });
    expect(result.cards[0].translations.it.text).toBeNull();
  });
});
