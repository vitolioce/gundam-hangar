import { useEffect } from 'react';
import { t } from '../i18n';
import { LocaleBootstrap, useLocale } from '../i18n/react';
import privacy from '../data/privacy.json';
import LanguageSwitcher from './LanguageSwitcher';
import Privacy from './Privacy';
import { WorkspacePresentation } from './WorkspacePresentation';
import { workspaceHref, type WorkspacePrefix } from '../domain/navigation';
export default function PrivacyDocument({ prefix = "" }: { prefix?: WorkspacePrefix }) {
  const locale = useLocale();
  const home = workspaceHref(prefix, "overview");
  useEffect(() => { document.title = `${t('common.privacy.local.storage')} — HANGAR`; }, [locale]);
  return <WorkspacePresentation.Provider value={{ modern: prefix === "", prefix }}>
    <LocaleBootstrap />
    <a className="skip-link" href="#privacy-content">{t('privacy.skip.to.privacy.notice')}</a>
    <div className="privacy-document">
      <header className="privacy-document-header"><a className="privacy-brand" href={home}>HANGAR</a><LanguageSwitcher /><a className="text-link" href={home}>{t('privacy.back.to.hangar')}</a></header>
      <main id="privacy-content"><Privacy /></main>
      <footer className="privacy-document-footer"><a className="text-link" href={home}>{t('privacy.back.to.hangar')}</a><a className="text-link" href={prefix === "/old" ? "/" : "/old"}>{t(prefix === "/old" ? "migration.new.interface" : "migration.classic.interface")}</a><span>HANGAR · {privacy.controller}</span></footer>
    </div>
  </WorkspacePresentation.Provider>;
}
