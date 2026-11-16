import { tacticsEffectText } from "./tactics-effect-text";
import { useEffect, useId, useRef, useState } from "react";
import "../styles/tactics-effect.css";

export default function TacticsEffect({ text: rawText }: { text: string | null }) {
  const text = tacticsEffectText(rawText);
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
    <p id={id} ref={paragraph} className={expanded ? undefined : "tactics-effect-preview"}>{text}</p>
    {(truncated || expanded) && <button type="button" className="text-link tactics-effect-toggle"
      aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : "Show full effect"}
    </button>}
  </div>;
}
