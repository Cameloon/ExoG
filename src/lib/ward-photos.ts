import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { sniffImage, uploadId } from "./uploads";

type Ward = Database["public"]["Tables"]["ward_listings"];
type WardWrite =
  | { kind: "create"; values: Omit<Ward["Insert"], "images"> }
  | { kind: "update"; id: string; values: Omit<Ward["Update"], "images"> };

export type WardPhotoWrite = {
  ownerId: string;
  files: File[];
  keptImages: string[];
  originalImages?: string[];
  write: WardWrite;
};

/** Internal storage/persistence seam; callers supply a complete record operation. */
export type WardPhotoAdapter = {
  upload(path: string, file: File, contentType: string): Promise<void>;
  remove(paths: string[]): Promise<void>;
  persist(write: WardWrite, images: string[]): Promise<Ward["Row"]>;
};

export function createWardPhotoWriter(adapter: WardPhotoAdapter) {
  const cleanup = async (paths: string[]) => {
    if (paths.length) await adapter.remove(paths).catch(() => {});
  };
  return async (input: WardPhotoWrite): Promise<Ward["Row"]> => {
    const { ownerId, write } = input;
    const files = [...input.files];
    const keptImages = [...input.keptImages];
    const originalImages = [...(input.originalImages ?? [])];
    const uploaded: string[] = [];
    let saved: Ward["Row"];
    try {
      for (const file of files) {
        const image = await sniffImage(file);
        if (!image) throw new Error(`${file.name}: Bitte ein unterstütztes Bild bis 10 MB auswählen.`);
        const path = `${ownerId}/${uploadId()}.${image.ext}`;
        await adapter.upload(path, file, image.mime);
        uploaded.push(path);
      }
      saved = await adapter.persist(write, [...keptImages, ...uploaded]);
    } catch (error) {
      await cleanup(uploaded);
      throw error;
    }
    // A committed record must never be treated as failed because storage cleanup failed.
    await cleanup(originalImages.filter(path => !saved.images.includes(path)));
    return saved;
  };
}

export function saveWardWithPhotos(client: SupabaseClient<Database>, input: WardPhotoWrite) {
  return createWardPhotoWriter({
    async upload(path, file, contentType) {
      const { error } = await client.storage.from("ward-images").upload(path, file, { contentType, upsert: false });
      if (error) throw new Error(error.message);
    },
    async remove(paths) {
      const { error } = await client.storage.from("ward-images").remove(paths);
      if (error) throw new Error(error.message);
    },
    async persist(write, images) {
      const operation = write.kind === "create"
        ? client.from("ward_listings").insert({ ...write.values, images })
        : client.from("ward_listings").update({ ...write.values, images }).eq("id", write.id);
      const { data, error } = await operation.select("*").single();
      if (error) throw new Error(error.message);
      return data;
    },
  })(input);
}
