import { en } from './en';
import { it } from './it';
export type Locale = 'en' | 'it';
export type TranslationKey = keyof typeof en;
export type Message = { key: TranslationKey; params?: Record<string, string | number | Message | MessageList> };
export type MessageList = { messages: (string | Message)[]; separator: string };
export const localeStorageKey = 'hangar.locale.v1';
export const normalizeLocale = (value: unknown): Locale => value === 'it' ? 'it' : 'en';
export const dictionaries: Record<Locale, Partial<Record<TranslationKey, string>>> = { en, it };
const warned = new Set<string>();
export function translate(locale: Locale, key: TranslationKey, params: Message['params'] = {}): string {
  locale = normalizeLocale(locale);
  if (!Object.hasOwn(en, key)) return '';
  const template = dictionaries[locale][key] || en[key];
  if (!template) return '';
  if (locale !== 'en' && !dictionaries[locale][key] && import.meta.env?.DEV && !warned.has(key)) {
    warned.add(key); console.warn(`[i18n] Missing ${locale} translation: ${key}`);
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : typeof value === 'object' ? ('messages' in value ? value.messages.map(item => renderMessage(locale, item)).join(value.separator) : translate(locale, value.key, value.params)) : String(value);
  });
}
export const describe = (key: TranslationKey, params?: Message['params']): Message => ({ key, params });
export const renderMessage = (locale: Locale, value: string | Message): string => typeof value === 'string' ? label(value, locale) : translate(locale, value.key, value.params);
let locale: Locale = 'en';
const listeners = new Set<() => void>();
export const getLocale = () => locale;
export const serverLocale = (): Locale => 'en';
export function readLocale(storage?: Pick<Storage, 'getItem'>): Locale {
  try { return normalizeLocale(storage?.getItem(localeStorageKey)); } catch { return 'en'; }
}
export function setLocale(value: Locale, persist = true) {
  locale = normalizeLocale(value);
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  if (persist && typeof window !== 'undefined') {
    try { window.localStorage.setItem(localeStorageKey, locale); } catch { /* Current-page selection still works. */ }
  }
  listeners.forEach(listener => listener());
}
export const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export function initializeLocale() {
  let selected: Locale = 'en';
  try { selected = readLocale(window.localStorage); } catch { /* Storage may be blocked. */ }
  setLocale(selected, false);
  document.documentElement.removeAttribute('data-locale-pending');
  const onStorage = (event: StorageEvent) => {
    if (event.key === localeStorageKey || event.key === null) {
      let next: Locale = 'en';
      try { next = readLocale(window.localStorage); } catch { /* Default to English. */ }
      setLocale(next, false);
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
/** Only complete, authored application labels are looked up. Card data is never passed here. */
const labelKeys = new Map<string, TranslationKey>(Object.entries(en).map(([key, value]) => [value, key as TranslationKey]));
export function label<T>(value: T, language: Locale = getLocale()): T {
  if (typeof value !== 'string') return value;
  const key = labelKeys.get(value);
  return (key ? translate(language, key) : value) as T;
}
export const t = (key: TranslationKey, params?: Message['params']) => translate(getLocale(), key, params);

/** Capture parameterized explanations alongside the English compatibility fields.
 * Reports retain IDs, numeric values, card names and messages independently of UI locale.
 */
export function createMessageCatalog() {
  const messages: Record<string, Message> = {};
  const parameter = (value: string | number | Message | MessageList) => typeof value === 'string'
    ? messages[value] ?? (labelKeys.has(value) ? describe(labelKeys.get(value)!) : value) : value;
  const text = (key: TranslationKey, params: Message['params'] = {}) => {
    const structured = Object.fromEntries(Object.entries(params).map(([name, value]) => [name, parameter(value)]));
    const message = describe(key, structured);
    const english = translate('en', key, structured);
    messages[english] = message;
    return english;
  };
  return { text, messages };
}
