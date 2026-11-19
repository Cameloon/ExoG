import { forwardRef } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import type { LinkProps, NavigateProps } from "react-router-dom";
import { workspaceTo } from "@/lib/workspace-routes";

export const WorkspaceLink = forwardRef<HTMLAnchorElement, LinkProps>((props, ref) => {
  const { pathname } = useLocation();
  return <Link {...props} ref={ref} to={workspaceTo(props.to, pathname.startsWith("/workspace"))} />;
});
WorkspaceLink.displayName = "WorkspaceLink";

export const WorkspaceNavigate = (props: NavigateProps) => {
  const { pathname } = useLocation();
  return <Navigate {...props} to={workspaceTo(props.to, pathname.startsWith("/workspace"))} />;
};
