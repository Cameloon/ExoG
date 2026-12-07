import { useEffect, useState } from "react";
import { useExternalSupabase } from "@/integrations/external/supabase";

/** Signed photo URLs for ward image paths, keyed by path. One implementation
 * for the record view and the intake preview. */
export function useWardPhotos(images: string[]) {
  const client = useExternalSupabase();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    if (!images.length) { setUrls({}); return; }
    void client.storage.from("ward-images").createSignedUrls(images, 900).then(({ data, error }) => {
      if (!active) return;
      if (error) setError(true);
      else setUrls(Object.fromEntries((data ?? []).flatMap(row => row.signedUrl && row.path ? [[row.path, row.signedUrl]] : [])));
    });
    return () => { active = false; };
  }, [client, images]);
  return { urls, error };
}
