import { useLocation, useNavigate } from "react-router-dom";
import type { NavigateOptions, To } from "react-router-dom";
import { workspaceTo } from "@/lib/workspace-routes";

export function useWorkspaceNavigate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (to: To | number, options?: NavigateOptions) =>
    typeof to === "number" ? navigate(to) : navigate(workspaceTo(to, pathname.startsWith("/workspace")), options);
}
