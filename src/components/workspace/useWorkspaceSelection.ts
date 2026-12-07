import { useCallback } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { parseWorkspaceSelection, serializeWorkspaceSelection } from "@/lib/workspace-selection";

export function useWorkspaceSelection() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const selectAnimal = useCallback((id: string) => {
    setParams(previous => serializeWorkspaceSelection(previous, { animalId: id }), { replace: true });
  }, [setParams]);
  return { ...parseWorkspaceSelection(location.pathname, params), selectAnimal };
}
