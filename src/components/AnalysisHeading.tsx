import { ArrowRight } from "lucide-react";
import { viewLabels, type View } from "../domain/navigation";
import { useWorkspacePresentation } from "./WorkspacePresentation";
import { SectionHeading } from "./ui";
import "../styles/analysis-tools.css";

export default function AnalysisHeading({ view, navigate }: {
  view: "attackLab" | "synergy";
  navigate: (view: View) => void;
}) {
  const { href, modern } = useWorkspacePresentation();
  const next = view === "attackLab" ? "synergy" : "attackLab";
  return <SectionHeading eyebrow="Analysis tools" title={viewLabels[view]}>
    {!modern && <a className="button button-secondary analysis-link" href={href(next)} onClick={event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      navigate(next);
    }}>
      {viewLabels[next]}<ArrowRight size={16} aria-hidden="true" />
    </a>}
  </SectionHeading>;
}
