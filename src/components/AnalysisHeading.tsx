import { ArrowRight } from "lucide-react";
import { viewLabels, viewPaths, type View } from "../domain/navigation";
import { SectionHeading } from "./ui";
import "../styles/analysis-tools.css";

export default function AnalysisHeading({ view, navigate }: {
  view: "attackLab" | "synergy";
  navigate: (view: View) => void;
}) {
  const next = view === "attackLab" ? "synergy" : "attackLab";
  return <SectionHeading eyebrow="Analysis tools" title={viewLabels[view]}>
    <a className="button button-secondary analysis-link" href={viewPaths[next]} onClick={event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      navigate(next);
    }}>
      {viewLabels[next]}<ArrowRight size={16} aria-hidden="true" />
    </a>
  </SectionHeading>;
}
