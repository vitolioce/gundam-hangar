import type { Card } from '../domain/schemas';
import { unitComponents } from '../data/unit-components';
import { italianCardTexts, type CardTextCatalog, type CardTextEntry, type CardTextField } from './card-text';

const numbers = (value: string) => [...value.matchAll(/[+-]?\d+(?:\.\d+)?/g)].map(match => match[0]).sort().join('|');
const tokens = (value: string) => [...value.matchAll(/\[([^\]]+)\]/g)].map(match => match[1].toLowerCase()
  .replace('prima del tiro di attacco', 'before attack roll')
  .replace('dopo il tiro di attacco', 'after attack roll')
  .replace('dopo il danno da combattimento', 'after combat damage')
  .replace('comando', 'command').replace('risposta', 'response').replace('continuo', 'ongoing')
  .replace('gittata', 'range').replace('forza', 'strength').replace('precisione', 'accuracy').replace('danno', 'damage')
  .replace(/^crit(?:ico|ical)?$/, 'critical').replace(/^fractures$/, 'fracture')
).sort().join('|');

/** Check local translations against the current English catalog without changing it. */
export function cardTranslationIssues(cards: readonly Card[], catalog: CardTextCatalog = italianCardTexts): string[] {
  const issues: string[] = [];
  const used = new Set<string>();
  const names = new Set(cards.flatMap(card => [card.name, ...card.sections?.map(section => section.name) ?? []]));
  function check(entry: CardTextEntry | undefined, source: string, location: string) {
    if (!entry) { issues.push(`Missing card translation: ${location}`); return; }
    if (entry.source !== source) issues.push(`Stale card translation: ${location}`);
    if (!entry.translation.trim()) issues.push(`Empty card translation: ${location}`);
    if (numbers(entry.source) !== numbers(entry.translation)) issues.push(`Changed numeric values: ${location}`);
    if (tokens(entry.source) !== tokens(entry.translation)) issues.push(`Changed rule tokens: ${location}`);
    for (const name of names) if (entry.source.includes(name) && !entry.translation.includes(name)) issues.push(`Changed official name ${name}: ${location}`);
  }
  for (const card of cards) {
    if (!card.code || card.source.kind !== 'official' || !card.source.verifiedAgainstOfficial || card.locallyEdited || card.isDemo) continue;
    const fields: [CardTextField, string | null][] = [['text', card.text], ...(card.sections ?? []).map(section =>
      [`section:${section.category}:${section.name}` as const, section.text] as [CardTextField, string | null])];
    const references = catalog.cards[card.code] ?? {};
    for (const [field, source] of fields) {
      if (!source) continue;
      const key = references[field];
      if (key) used.add(key);
      check(key ? catalog.messages[key] : undefined, source, `${card.code}/${field}`);
    }
    for (const field of Object.keys(references)) if (!fields.some(([name, source]) => name === field && source)) issues.push(`Unused card field: ${card.code}/${field}`);
  }
  for (const key of Object.keys(catalog.messages)) if (!used.has(key)) issues.push(`Unused card translation: ${key}`);
  for (const code of Object.keys(catalog.cards)) if (!cards.some(card => card.code === code)) issues.push(`Unknown translated card: ${code}`);
  for (const component of Object.values(unitComponents)) check(catalog.components[component.code], component.effect, component.code);
  for (const code of Object.keys(catalog.components)) if (!Object.values(unitComponents).some(component => component.code === code)) issues.push(`Unknown translated component: ${code}`);
  return issues;
}
