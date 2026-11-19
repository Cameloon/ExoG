import { useContext, useEffect } from "react";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";
export function useWorkspaceDraft(dirty: boolean, busy = false) {
  const navigation = useContext(WorkspaceNavigationGuardContext);
  useEffect(() => navigation?.register(() => !busy && (!dirty || window.confirm("Nicht gespeicherte Eingaben verwerfen?"))), [navigation, dirty, busy]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);
}
