import { createContext, useContext } from "react";
import { workspaceHref, type View, type WorkspacePrefix } from "../domain/navigation";

export const WorkspacePresentation = createContext<{ modern: boolean; prefix: WorkspacePrefix }>({
  modern: false,
  prefix: "",
});

export function useWorkspacePresentation() {
  const { modern, prefix } = useContext(WorkspacePresentation);
  return { modern, href: (view: View) => workspaceHref(prefix, view) };
}
