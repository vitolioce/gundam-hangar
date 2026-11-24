import { useSyncExternalStore, useEffect } from 'react';
import { getLocale, serverLocale, subscribe, initializeLocale, translate, label, renderMessage, type TranslationKey, type Message } from './index';
export function useLocale() { return useSyncExternalStore(subscribe, getLocale, serverLocale); }
export function useTranslation() {
  const locale = useLocale();
  return { locale, t: (key: TranslationKey, params?: Message['params']) => translate(locale, key, params), label: (value: string) => label(value, locale), message: (value: string | Message) => renderMessage(locale, value) };
}
export function LocaleBootstrap() {
  useEffect(initializeLocale, []);
  return null;
}
