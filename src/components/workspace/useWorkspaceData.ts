import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/auth-context";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchMyWards, fetchLiveSentinelProfile, type WardRow } from "@/lib/care-logs";
import { fetchDuties } from "@/lib/duties";
import { reflectWardAssignments } from "@/lib/enclosures";
import { fetchMyWardAssignmentRequests, type IncomingWardAssignmentRequest } from "@/lib/ward-assignment-requests";
import { fetchMyShelter, fetchShelterWards, fetchWardsByRegion, fetchWardInterests, fetchMyWardInterests, type MyWardInterest } from "@/lib/shelters";
import type { Duty, SentinelProfile } from "@/lib/dashboard-data";
import type { Shelter, WardInterest } from "@/lib/types";

export type WorkspaceAnimal = WardRow & { owned: boolean };
export function useWorkspaceData() {
  const auth = useAuth();
  const client = useExternalSupabase();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ animals: WorkspaceAnimal[]; duties: Duty[]; profile: SentinelProfile | null; requests: IncomingWardAssignmentRequest[]; shelter: Shelter | null; interests: WardInterest[]; myInterests: MyWardInterest[]; loading: boolean; error: string | null }>({ animals: [], duties: [], profile: null, requests: [], shelter: null, interests: [], myInterests: [], loading: true, error: null });
  const userId = auth.user?.id;
  const displayName = auth.user?.displayName;
  const email = auth.user?.email;
  useEffect(() => {
    if (!userId || auth.role === "user") { setState(s => ({ ...s, loading: false })); return; }
    let live = true;
    setState(s => ({ ...s, loading: true, error: null }));
    void (async () => {
      const owned: WardRow[] = [];
      for (let page = 0; live; page++) {
        const batch = await fetchMyWards(client, userId, page, 100);
        owned.push(...batch);
        if (batch.length < 100) break;
      }
      const ownIds = new Set(owned.map(w => w.id));
      const animals: WorkspaceAnimal[] = owned.map(w => ({ ...w, owned: true }));
      let shelter: Shelter | null = null;
      if (auth.role === "behoerde" && auth.region) {
        const regional = await fetchWardsByRegion(client, auth.region);
        for (const w of regional) if (!ownIds.has(w.id)) animals.push({ ...w, owned: false });
      } else if (auth.role === "einrichtung") {
        shelter = await fetchMyShelter(client, userId);
        if (shelter) for (const w of await fetchShelterWards(client, shelter.id)) if (!ownIds.has(w.id)) animals.push({ ...w, owned: false });
      }
      const [profile, requests] = await Promise.all([
        fetchLiveSentinelProfile(client, userId, displayName ?? "", email ?? "", owned.length),
        fetchMyWardAssignmentRequests(client, userId),
      ]);
      const duties: Duty[] = [];
      for (let page = 0; live; page++) {
        const batch = await fetchDuties(client, userId, page, 200);
        duties.push(...batch);
        if (batch.length < 200) break;
      }
      const [interests, myInterests] = await Promise.all([
        shelter ? fetchWardInterests(client, shelter.id) : Promise.resolve([] as WardInterest[]),
        auth.isSentinel ? fetchMyWardInterests(client, userId) : Promise.resolve([] as MyWardInterest[]),
      ]);
      if (live) setState({ animals, duties, profile: { ...profile, enclosures: reflectWardAssignments(profile.enclosures, owned) }, requests, shelter, interests, myInterests, loading: false, error: null });
    })().catch(error => { if (live) setState(s => ({ ...s, loading: false, error: error instanceof Error ? error.message : "Daten konnten nicht geladen werden." })); });
    return () => { live = false; };
  }, [client, userId, auth.role, auth.region, auth.isSentinel, displayName, email, revision]);
  return { ...state, setState, reload: () => setRevision(r => r + 1), client, auth };
}
export type WorkspaceData = ReturnType<typeof useWorkspaceData>;

/** A shelter keeps managing its animals even after they move to a sentinel. */
export function managesAnimal(data: WorkspaceData, animal: WorkspaceAnimal): boolean {
  if (animal.owned || data.auth.isAdmin) return true;
  if (data.auth.isEinrichtung && data.shelter && animal.shelter_id === data.shelter.id) return true;
  if (data.auth.isBehoerde && data.auth.region && animal.region === data.auth.region) return true;
  return false;
}