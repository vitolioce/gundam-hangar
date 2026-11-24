import { en } from './en';
import { it } from './it';
import { getLocale, label, translate, type Locale, type TranslationKey } from './index';
import { legacyMatchKeys } from './legacy-keys';

/** Presentation adapter for canonical notices and historical match logs.
 * Matches complete authored templates, preserving stored English, IDs and free-text values.
 * Live intelligence reports use structured messages directly instead.
 */
const keys = [...new Set<TranslationKey>([...legacyMatchKeys, ...Object.keys(en).filter(key =>
  /^(rules|app|builder|squadexport)\./.test(key)) as TranslationKey[]])];
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const templates = keys.flatMap(key => [en[key], it[key]].filter(Boolean).flatMap(template => {
  const names: string[] = [];
  let pattern = '', offset = 0;
  for (const match of template.matchAll(/\{(\w+)\}/g)) {
    pattern += escape(template.slice(offset, match.index)) + '(.*?)';
    names.push(match[1]); offset = match.index! + match[0].length;
  }
  if (!names.length) return [];
  pattern += escape(template.slice(offset));
  return [{ key, names, expression: new RegExp(`^${pattern}$`, 'u'), specificity: template.replace(/\{\w+\}/g, '').length }];
})).sort((a, b) => b.specificity - a.specificity);
const enumValues = new Set(['You', 'Opponent', 'Manual score correction', 'applied', 'removed', 'marked used',
  'on the battlefield', 'in Reserve', 'returned to available (manual correction)', '; +2 VP for rescuing a Garrison',
  ' Draw three new tactics cards.', ' Follow the scenario’s draw instructions.']);
const exactKeys = new Map<string, TranslationKey>();
const enumKeys = new Map<string, TranslationKey>();
for (const [key, english] of Object.entries(en) as [TranslationKey, string][]) {
  exactKeys.set(english, key);
  if (it[key]) exactKeys.set(it[key], key);
  if (enumValues.has(english)) {
    enumKeys.set(english, key);
    if (it[key]) enumKeys.set(it[key], key);
  }
}
export function localizeNotice(value: string, locale: Locale = getLocale()): string {
  const exactKey = exactKeys.get(value);
  if (exactKey) return translate(locale, exactKey);
  const exact = label(value, locale);
  if (exact !== value) return exact;
  for (const { key, names, expression } of templates) {
    const match = expression.exec(value);
    if (!match) continue;
    const params = Object.fromEntries(names.map((name, i) => {
      const enumKey = enumKeys.get(match[i + 1]);
      return [name, enumKey ? translate(locale, enumKey) : match[i + 1]];
    }));
    return translate(locale, key, params);
  }
  return value;
}
