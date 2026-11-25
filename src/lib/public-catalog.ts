import italian from '../i18n/cards/it.json';
import printed from '../data/intelligence/printed.json';
import { unitComponentFor } from '../data/unit-components';

interface CatalogCard {
  code: string | null;
  text: string | null;
  sections?: { category: string; name: string; text: string }[];
}

interface Translation { source: string; translation: string }
const translationKeys: Record<string, Record<string, string>> = italian.cards;
const messages: Record<string, Translation> = italian.messages;
const componentTranslations: Record<string, Translation> = italian.components;
const printedByCode = new Map(printed.cards.map(card => [card.code, card]));

function components(code: string | null) {
  const component = unitComponentFor(code);
  if (!component) return [];
  const entry = componentTranslations[component.code];
  return [{
    ...component,
    translations: { it: entry?.source === component.effect ? entry : null },
  }];
}

function translation(code: string | null, field: string, source: string | null) {
  const key = code && translationKeys[code]?.[field];
  const entry = key ? messages[key] : undefined;
  // Match the UI's source check: outdated translations must not describe revised rules.
  return source && entry?.source === source && entry.translation.trim() ? entry : null;
}

export function publicCatalog<T extends { cards: CatalogCard[] }>(catalog: T) {
  const { cards, ...metadata } = catalog;
  return {
    ...metadata,
    cards: cards.map(card => ({
      ...card,
      printed: card.code ? printedByCode.get(card.code) ?? null : null,
      components: components(card.code),
      translations: {
        it: {
          text: translation(card.code, 'text', card.text),
          sections: (card.sections ?? []).flatMap(section => {
            const entry = translation(card.code, `section:${section.category}:${section.name}`, section.text);
            return entry ? [{ category: section.category, name: section.name, ...entry }] : [];
          }),
        },
      },
    })),
  };
}

export function catalogResponse(catalog: Parameters<typeof publicCatalog>[0]) {
  return new Response(JSON.stringify(publicCatalog(catalog)), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    },
  });
}
