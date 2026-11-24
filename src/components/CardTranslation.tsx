import type { Card } from '../domain/schemas';
import { unitComponentFor } from '../data/unit-components';
import { t } from '../i18n';
import { cardComponentText, cardText, hasCardTranslation } from '../i18n/card-text';
import { useLocale } from '../i18n/react';
import '../styles/card-translations.css';

export function CardTranslationBadge({ card }: { card: Card }) {
  useLocale();
  return hasCardTranslation(card) ? <span className="card-translation-badge">{t('cards.translation.badge')}</span> : null;
}
export function CardOriginalText({ card }: { card: Card }) {
  useLocale();
  if (!hasCardTranslation(card)) return null;
  const component = unitComponentFor(card.code);
  return <details className="card-original-text">
    <summary>{t('cards.translation.original')}</summary>
    <p className="card-translation-explanation">{t('cards.translation.explanation')}</p>
    <div lang="en">
      {cardText(card).original && <p className="whitespace-pre-wrap">{card.text}</p>}
      {card.sections?.filter(section => section.text).map(section => <section key={`${section.category}:${section.name}`}>
        <h4>{section.name}</h4><p className="whitespace-pre-wrap">{section.text}</p>
      </section>)}
      {component && cardComponentText(card, component).translated && <section>
        <h4>{component.name}</h4><p>{component.effect}</p>
      </section>}
    </div>
  </details>;
}
