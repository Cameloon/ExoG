import type { To } from "react-router-dom";

const workspaceRoute = (path: string) => [
  "/dashboard", "/care", "/wards", "/sentinels", "/account", "/admin",
  "/behoerde", "/shelters", "/sentinel/apply", "/sentinel/network",
].some((base) => path === base || path.startsWith(`${base}/`));

export function workspaceTo(to: To, active: boolean): To {
  if (!active) return to;
  if (typeof to !== "string") {
    if (!to.pathname || !workspaceRoute(to.pathname)) return to;
    return { ...to, pathname: to.pathname === "/dashboard" ? "/workspace" : `/workspace${to.pathname}` };
  }
  const match = to.match(/^([^?#]*)(.*)$/);
  const path = match?.[1] ?? "";
  if (!workspaceRoute(path)) return to;
  const suffix = match?.[2] ?? "";
  if (path === "/wards" && /[?&](new|edit|documents)=/.test(suffix)) return `/workspace/wards/manage${suffix}`;
  if (path === "/behoerde" && /[?&]ward=/.test(suffix)) return `/workspace/behoerde/vorgang${suffix}`;
  return `${path === "/dashboard" ? "/workspace" : `/workspace${path}`}${suffix}`;
}
