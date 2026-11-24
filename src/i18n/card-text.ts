import type { Card } from '../domain/schemas';
import { getLocale, type Locale } from './index';
import italian from './cards/it.json';

export type CardSection = NonNullable<Card['sections']>[number];
export type CardTextField = 'text' | `section:${CardSection['category']}:${string}`;
export interface CardTextEntry { source: string; translation: string }
export interface CardTextCatalog {
  cards: Record<string, Partial<Record<CardTextField, string>>>;
  messages: Record<string, CardTextEntry>;
  components: Record<string, CardTextEntry>;
}
export interface ResolvedCardText {
  text: string | null;
  original: string | null;
  translated: boolean;
}
export const italianCardTexts: CardTextCatalog = italian;
const catalogs: Partial<Record<Locale, CardTextCatalog>> = { it: italianCardTexts };
const official = (card: Card) => card.source.kind === 'official' &&
  card.source.verifiedAgainstOfficial === true && !card.locallyEdited && !card.isDemo;

function resolve(source: string | null, entry?: CardTextEntry): ResolvedCardText {
  // An exact source match prevents stale translations from masking a revised card.
  const translated = Boolean(source && entry?.source === source && entry.translation.trim());
  return { text: translated ? entry!.translation : source, original: source, translated };
}
export function cardText(card: Card, locale: Locale = getLocale()): ResolvedCardText {
  const catalog = catalogs[locale];
  const key = card.code && catalog?.cards[card.code]?.text;
  return resolve(card.text, official(card) && key ? catalog?.messages[key] : undefined);
}
export function cardSectionText(card: Card, section: CardSection, locale: Locale = getLocale()): ResolvedCardText {
  const catalog = catalogs[locale];
  const field: CardTextField = `section:${section.category}:${section.name}`;
  const key = card.code && catalog?.cards[card.code]?.[field];
  return resolve(section.text, official(card) && key ? catalog?.messages[key] : undefined);
}
export function cardComponentText(card: Card, component: { code: string; effect: string }, locale: Locale = getLocale()): ResolvedCardText {
  return resolve(component.effect, official(card) ? catalogs[locale]?.components[component.code] : undefined);
}
export function hasCardTranslation(card: Card, locale: Locale = getLocale()): boolean {
  return cardText(card, locale).translated || Boolean(card.sections?.some(section => cardSectionText(card, section, locale).translated));
}
export function translatedCardSearchText(card: Card, locale: Locale = getLocale()): string {
  return [cardText(card, locale), ...(card.sections ?? []).map(section => cardSectionText(card, section, locale))]
    .filter(result => result.translated).map(result => result.text).join(' ');
}
