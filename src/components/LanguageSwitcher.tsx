import { t } from "../i18n";
import { useLocale } from '../i18n/react';
import { setLocale } from '../i18n';
import '../styles/i18n.css';
export default function LanguageSwitcher() {
  const locale = useLocale();
  return <div className="language-switcher" role="group" aria-label={t('common.interface.language')}>
    {(['en', 'it'] as const).map(value => <button key={value} type="button" lang={value} aria-label={value === 'en' ? 'English' : 'Italiano'} aria-pressed={locale === value} onClick={() => setLocale(value)}>{value.toUpperCase()}</button>)}
  </div>;
}
