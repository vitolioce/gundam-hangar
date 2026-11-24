import { t } from "../i18n";
import { useLocale } from "../i18n/react";
export default function GundamHangarBrand() {
  useLocale();
  return <span className="next-brand-logo">
    <img src="/images/gundam-hangar.png" alt={t("gundamhangarbrand.gundam.hangar")} width={1733} height={907}
      decoding="async" />
  </span>;
}
