import { describe, expect, it } from "vitest";
import { parseWorkspaceSelection, serializeWorkspaceSelection, workspaceLandmark } from "@/lib/workspace-selection";

describe("workspace selection", () => {
  it("resolves legacy aliases with explicit animal selection taking precedence", () => {
    expect(parseWorkspaceSelection("/workspace/wards/path-id", "?animal=chosen&ward=old&case=CASE&template=cites"))
      .toEqual({ animalId: "chosen", caseCode: "CASE", template: "cites" });
    expect(parseWorkspaceSelection("/workspace/care", "?ward=legacy").animalId).toBe("legacy");
    expect(parseWorkspaceSelection("/workspace/wards/path-id", "").animalId).toBe("path-id");
    expect(parseWorkspaceSelection("/workspace/wards/%61nimal", "").animalId).toBe("animal");
  });

  it("rejects unknown templates and keeps management routes out of selection", () => {
    expect(parseWorkspaceSelection("/workspace/wards/advanced", "?template=bogus"))
      .toEqual({ animalId: null, caseCode: null, template: null });
    expect(parseWorkspaceSelection("/workspace/wards/manage", "").animalId).toBeNull();
  });

  it("replaces stale aliases while preserving unrelated query state", () => {
    const params = serializeWorkspaceSelection("ward=old&case=CASE&search=gecko&template=cites", { animalId: "new" });
    expect(Object.fromEntries(params)).toEqual({ animal: "new", search: "gecko", template: "cites" });
    expect(parseWorkspaceSelection("/workspace/care", params).animalId).toBe("new");
    expect(serializeWorkspaceSelection(params, { caseCode: "NEXT", template: null }).toString()).toBe("search=gecko&case=NEXT");
  });
});

describe("workspace landmarks", () => {
  it.each(["/workspace", "/workspace/care", "/workspace/documents", "/workspace/wards/manage", "/workspace/wards/id", "/workspace/behoerde"])("wraps %s in the shell main", pathname => {
    expect(workspaceLandmark(pathname)).toBe("shell-main");
  });
  it.each(["/workspace/wards/advanced", "/workspace/shelters/manage", "/workspace/admin/manage", "/workspace/access"])("keeps embedded content for %s", pathname => {
    expect(workspaceLandmark(pathname)).toBe("content");
  });
  it("preserves the authority page's own main", () => {
    expect(workspaceLandmark("/workspace/behoerde/vorgang")).toBe("child-main");
  });
});
