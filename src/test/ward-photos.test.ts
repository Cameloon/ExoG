import { File as NodeFile } from "node:buffer";
import { describe, expect, it } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { createWardPhotoWriter, type WardPhotoAdapter, type WardPhotoWrite } from "@/lib/ward-photos";

type Ward = Database["public"]["Tables"]["ward_listings"]["Row"];
const existing: Ward = {
  id: "ward", owner_id: "owner", case_code: "EG-1", common_name: "Gecko",
  background: "", care_requirements: "", space_requirements: "", images: ["owner/old.jpg", "owner/keep.jpg"],
  age_estimate: null, cites_listing: null, created_at: "", updated_at: "", lab_report_path: null,
  legal_custody: false, intake_type: "unknown", origin_context: null, placement_type: "pflegestelle",
  quarantine_status: "unknown", quarantine_until: null, region: null, shelter_id: null,
  scientific_name: null, sex: null, size_estimate: null, status: "under_review", urgency: "standard", visibility: "vetted_only",
};
const photo = (name = "photo.jpg", bytes = [0xff, 0xd8, 0xff]) => new NodeFile([new Uint8Array(bytes)], name) as unknown as File;

class MemoryPhotos implements WardPhotoAdapter {
  objects = new Set(existing.images);
  row = structuredClone(existing);
  failUploadAt = 0;
  failPersist = false;
  failRemove = false;
  uploadCount = 0;
  writes = 0;
  removed: string[] = [];
  objectsAtCommit = new Set<string>();
  async upload(path: string) {
    if (++this.uploadCount === this.failUploadAt) throw new Error("upload failed");
    this.objects.add(path);
  }
  async remove(paths: string[]) {
    if (this.failRemove) throw new Error("cleanup failed");
    for (const path of paths) {
      this.objects.delete(path);
      this.removed.push(path);
    }
  }
  async persist(write: WardPhotoWrite["write"], images: string[]) {
    this.writes++;
    if (this.failPersist) throw new Error("record failed");
    if (images.some(path => !this.objects.has(path))) throw new Error("missing photo at commit");
    this.objectsAtCommit = new Set(this.objects);
    this.row = { ...this.row, ...write.values, id: write.kind === "update" ? write.id : "created", images };
    return this.row;
  }
}

const edit = (files: File[] = [photo()]): WardPhotoWrite => ({
  ownerId: "owner", files, keptImages: ["owner/keep.jpg"], originalImages: [...existing.images],
  write: { kind: "update", id: existing.id, values: { common_name: "Updated Gecko" } },
});

describe("Tierakte photo writes", () => {
  it("creates a record with verified uploads and the persisted row", async () => {
    const adapter = new MemoryPhotos();
    const saved = await createWardPhotoWriter(adapter)({
      ownerId: "owner", files: [photo("fake.png")], keptImages: [],
      write: { kind: "create", values: { owner_id: "owner", case_code: "EG-2", common_name: "Gecko", background: "", care_requirements: "", space_requirements: "" } },
    });
    expect(saved.id).toBe("created");
    expect(saved.images).toEqual([expect.stringMatching(/^owner\/.+\.jpg$/)]);
    expect(adapter.objects.has(saved.images[0])).toBe(true);
  });

  it("keeps retained photos, replaces removed photos only after saving, and returns updated facts", async () => {
    const adapter = new MemoryPhotos();
    const saved = await createWardPhotoWriter(adapter)(edit());
    expect(saved.common_name).toBe("Updated Gecko");
    expect(saved.images).toHaveLength(2);
    expect(saved.images[0]).toBe("owner/keep.jpg");
    expect(adapter.objectsAtCommit.has("owner/old.jpg")).toBe(true);
    expect(adapter.objects).toEqual(new Set(saved.images));
    expect(adapter.removed).toEqual(["owner/old.jpg"]);
  });

  it("removes a photo without uploading or replacing other record fields", async () => {
    const adapter = new MemoryPhotos();
    const input = edit([]);
    input.write = { kind: "update", id: existing.id, values: {} };
    const saved = await createWardPhotoWriter(adapter)(input);
    expect(saved.common_name).toBe(existing.common_name);
    expect(saved.images).toEqual(["owner/keep.jpg"]);
    expect(adapter.uploadCount).toBe(0);
  });

  it("rejects invalid images and compensates earlier uploads without touching the old record", async () => {
    const adapter = new MemoryPhotos();
    await expect(createWardPhotoWriter(adapter)(edit([photo(), photo("invalid.svg", [1, 2, 3])]))).rejects.toThrow("invalid.svg");
    expect(adapter.writes).toBe(0);
    expect(adapter.objects).toEqual(new Set(existing.images));
    expect(adapter.row).toEqual(existing);
  });

  it("compensates a partial upload failure and never removes previously saved images", async () => {
    const adapter = new MemoryPhotos();
    adapter.failUploadAt = 2;
    await expect(createWardPhotoWriter(adapter)(edit([photo(), photo()]))).rejects.toThrow("upload failed");
    expect(adapter.writes).toBe(0);
    expect(adapter.objects).toEqual(new Set(existing.images));
  });

  it("compensates a failed record write while preserving the original images", async () => {
    const adapter = new MemoryPhotos();
    adapter.failPersist = true;
    await expect(createWardPhotoWriter(adapter)(edit())).rejects.toThrow("record failed");
    expect(adapter.row).toEqual(existing);
    expect(adapter.objects).toEqual(new Set(existing.images));
  });

  it("preserves the original write error if compensating storage deletion also fails", async () => {
    const adapter = new MemoryPhotos();
    adapter.failPersist = true;
    adapter.failRemove = true;
    await expect(createWardPhotoWriter(adapter)(edit())).rejects.toThrow("record failed");
    expect(adapter.row).toEqual(existing);
  });

  it("returns committed success if deleting an obsolete storage object fails", async () => {
    const adapter = new MemoryPhotos();
    adapter.failRemove = true;
    const saved = await createWardPhotoWriter(adapter)(edit());
    expect(saved.common_name).toBe("Updated Gecko");
    expect(adapter.objects.has(saved.images[1])).toBe(true);
    expect(adapter.objects.has("owner/old.jpg")).toBe(true);
    expect(adapter.writes).toBe(1);
  });
});
