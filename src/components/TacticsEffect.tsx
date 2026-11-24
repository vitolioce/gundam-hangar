import { label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import type { Card } from "../domain/schemas";
import { cardText } from "../i18n/card-text";
import { CardTranslationBadge } from "./CardTranslation";
import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useId, useRef, useState } from "react";
import "../styles/tactics-effect.css";

export default function TacticsEffect({ card, text: rawText = card?.text ?? null }: { card?: Card; text?: string | null }) {
  useLocale();
  const text = tacticsEffectText(card ? cardText(card).text : rawText);
  const id = useId();
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const element = paragraph.current;
    if (!element || expanded) return;
    let active = true;
    function measure() {
      if (active && element?.clientHeight)
        setTruncated(element.scrollHeight > element.clientHeight + 1);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [expanded, text]);

  if (!text) return null;

  return <div className="tactics-effect">
    {card && <CardTranslationBadge card={card} />}
    <p id={id} ref={paragraph} className={expanded ? undefined : "tactics-effect-preview"}>{text}</p>
    {(truncated || expanded) && <button type="button" className="text-link tactics-effect-toggle"
      aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
      {localize(expanded ? "Show less" : "Show full effect")}
    </button>}
  </div>;
}
