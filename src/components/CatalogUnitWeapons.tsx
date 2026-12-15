import { useEffect, useState } from "react";
import type { Card } from "../domain/schemas";
import type { listPrintedAttackProfiles } from "../domain/intelligence/semantics";
import { cardSectionText } from "../i18n/card-text";
import { t } from "../i18n";
import { useLocale } from "../i18n/react";

type Profile = Awaited<ReturnType<typeof listPrintedAttackProfiles>>[number];
export function weaponEffectText(name: string, text: string | null): string | null {
  const [first, ...body] = text?.trim().split(/\r?\n/) ?? [];
  return first?.trim().toLowerCase() === name.trim().toLowerCase() ? body.join("\n").trim() || null : text;
}

export function CatalogUnitWeapons({ card }: { card: Card }) {
  useLocale();
  const [verified, setVerified] = useState<{ card: Card; profiles: Profile[] }>();
  useEffect(() => {
    let current = true;
    const finish = (profiles: Profile[]) => { if (current) setVerified({ card, profiles }); };
    void import("../domain/intelligence/semantics")
      .then(({ listPrintedAttackProfiles }) => listPrintedAttackProfiles(card))
      .then(finish, () => finish([]));
    return () => { current = false; };
  }, [card]);
  const sections = card.sections?.filter(section => section.category === "attack") ?? [];
  const profiles = verified?.card === card ? verified.profiles : undefined;
  if (!sections.length) return null;
  return <section className="detail-gameplay-section" aria-label={t("catalog.weapons.and.attacks")}>
    <h3>{t("catalog.weapons.and.attacks")}</h3>
    <div className="focused-weapon-list">{sections.map((section, index) => {
      const profile = profiles?.find(item => item.name === section.name);
      const effect = weaponEffectText(section.name, cardSectionText(card, section).text);
      return <article className="focused-weapon" key={index}>
        <h4>{section.name}</h4>
        {profile ? <dl className="weapon-profile">
          <div><dt>{t("attacklab.tl")}</dt><dd>{profile.timelineCost}</dd></div>
          <div><dt>{t("catalog.weapon.range")}</dt><dd>{profile.range.kind === "numeric" ? profile.range.value : "SP"}</dd></div>
          <div><dt>{t("attacklab.strength")}</dt><dd>{profile.strength}</dd></div>
        </dl> : profiles ? <p>{t("catalog.weapon.unverified")}</p> : null}
        {effect && <p className="whitespace-pre-wrap">{effect}</p>}
      </article>;
    })}</div>
  </section>;
}
