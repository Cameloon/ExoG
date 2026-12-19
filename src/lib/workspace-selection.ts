import { matchRoutes } from "react-router-dom";
import { parseDocumentKey, type DocumentKey } from "./animal-workflow";

export function parseWorkspaceSelection(pathname: string, search: string | URLSearchParams) {
  const params = new URLSearchParams(search);
  const routeId = matchRoutes([{ path: "/workspace/wards/:id" }], pathname)?.[0].params.id;
  const animalId = params.get("animal") || params.get("ward") ||
    (routeId && !["manage", "advanced"].includes(routeId) ? routeId : null);
  return { animalId, caseCode: params.get("case"), template: parseDocumentKey(params.get("template")) };
}

export function serializeWorkspaceSelection(search: string | URLSearchParams, selection: { animalId?: string | null; caseCode?: string | null; template?: DocumentKey | null }) {
  const params = new URLSearchParams(search);
  if ("animalId" in selection || "caseCode" in selection) {
    params.delete("enclosure");
    params.delete("animal");
    params.delete("ward");
    params.delete("case");
    if (selection.animalId) params.set("animal", selection.animalId);
    else if (selection.caseCode) params.set("case", selection.caseCode);
  }
  if ("template" in selection) {
    params.delete("template");
    if (selection.template) params.set("template", selection.template);
  }
  return params;
}

type Landmark = "shell-main" | "child-main" | "content";
const landmarkRoutes = [
  ...["", "dashboard", "contacts", "care", "housing", "documents", "placements", "authority", "identification", "account", "admin", "messages", "shelters", "sentinels", "wards", "wards/manage", "wards/:id", "behoerde"].map(path => ({ path: `/workspace${path ? `/${path}` : ""}`, handle: "shell-main" as Landmark })),
  { path: "/workspace/wards/advanced", handle: "content" as Landmark },
  { path: "/workspace/behoerde/vorgang", handle: "child-main" as Landmark },
];

export function workspaceLandmark(pathname: string): Landmark {
  return matchRoutes(landmarkRoutes, pathname)?.at(-1)?.route.handle ?? "content";
}
