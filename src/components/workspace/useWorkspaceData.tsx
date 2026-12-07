import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/auth-context";
import { useExternalSupabase } from "@/integrations/external/supabase";
import { fetchMyWards, fetchLiveSentinelProfile, type WardRow } from "@/lib/care-logs";
import { addDuty, fetchDuties, setDutyDone, type NewDuty } from "@/lib/duties";
import { assignWardToEnclosure, reflectWardAssignments, saveEnclosures } from "@/lib/enclosures";
import { fetchMyWardAssignmentRequests, respondToWardAssignmentRequest, type IncomingWardAssignmentRequest } from "@/lib/ward-assignment-requests";
import { fetchMyShelter, fetchShelterWards, fetchWardsByRegion, fetchWardInterests, fetchMyWardInterests, setInterestStatus, type MyWardInterest } from "@/lib/shelters";
import { fetchUnreadMessageCount, markMessagesRead } from "@/lib/messages";
import { sniffImage, uploadId } from "@/lib/uploads";
import type { Duty, EnclosureSlot, SentinelProfile } from "@/lib/dashboard-data";
import type { Shelter, WardInterest } from "@/lib/types";
import { canCreateAnimal, canManageAnimal, canAssignAnimal } from "@/lib/workspace-permissions";
import type { Database } from "@/integrations/supabase/types";

export type WorkspaceAnimal = WardRow & { owned: boolean };
type WardInsert = Omit<Database["public"]["Tables"]["ward_listings"]["Insert"], "owner_id" | "shelter_id">;
type WorkspaceState = { animals: WorkspaceAnimal[]; duties: Duty[]; profile: SentinelProfile | null; requests: IncomingWardAssignmentRequest[]; shelter: Shelter | null; interests: WardInterest[]; myInterests: MyWardInterest[]; unread: number; loading: boolean; error: string | null };

/** The workspace store: one aggregate read plus named mutations. Callers never
 * see setState or the raw client — cache patches and refresh live here. */
export function useWorkspaceData(route = "") {
  const auth = useAuth();
  const client = useExternalSupabase();
  const [revision, setRevision] = useState(0);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [state, setState] = useState<WorkspaceState>({ animals: [], duties: [], profile: null, requests: [], shelter: null, interests: [], myInterests: [], unread: 0, loading: true, error: null });
  const userId = auth.user?.id;
  const displayName = auth.user?.displayName;
  const email = auth.user?.email;
  const mutationRevision = useRef(0);
  const loadedRoute = useRef<string | null>(null);
  const identity = `${userId ?? ""}:${auth.role}:${auth.region ?? ""}`;
  const activeIdentity = useRef(identity);
  activeIdentity.current = identity;
  const reload = useCallback(() => {
    mutationRevision.current += 1;
    setRevision(value => value + 1);
  }, []);
  const commit = (update: (current: WorkspaceState) => WorkspaceState) => {
    if (activeIdentity.current !== identity) return;
    mutationRevision.current += 1;
    setState(update);
  };
  useEffect(() => {
    const refresh = () => { if (document.visibilityState !== "hidden") reload(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [reload]);
  useEffect(() => {
    if (!userId || auth.role === "user") {
      setState({ animals: [], duties: [], profile: null, requests: [], shelter: null, interests: [], myInterests: [], unread: 0, loading: false, error: null });
      return;
    }
    let live = true;
    const startedRevision = mutationRevision.current;
    setRefreshError(null);
    setState(s => ({ ...s, loading: loadedRoute.current !== route, error: null }));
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
      const canMessage = auth.isAdmin || auth.isBehoerde || auth.isSentinel;
      const [profile, requests, unread] = await Promise.all([
        fetchLiveSentinelProfile(client, userId, displayName ?? "", email ?? "", owned.length),
        fetchMyWardAssignmentRequests(client, userId),
        // Missing migration 00045 must not take the whole workspace down.
        canMessage ? fetchUnreadMessageCount(client, userId).catch(() => 0) : Promise.resolve(0),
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
      if (!live) return;
      if (startedRevision !== mutationRevision.current) { reload(); return; }
      loadedRoute.current = route;
      setState({ animals, duties, profile: { ...profile, enclosures: reflectWardAssignments(profile.enclosures, owned) }, requests, shelter, interests, myInterests, unread, loading: false, error: null });
    })().catch(error => {
      if (!live) return;
      if (startedRevision !== mutationRevision.current) { reload(); return; }
      const message = error instanceof Error ? error.message : "Daten konnten nicht geladen werden.";
      if (loadedRoute.current === route) setRefreshError(message);
      else setState(s => ({ ...s, loading: false, error: message }));
    });
    return () => { live = false; };
  }, [client, userId, auth.role, auth.region, auth.isSentinel, auth.isAdmin, auth.isBehoerde, displayName, email, revision, route, reload]);

  const saveTask = async (input: Omit<NewDuty, "ownerId">) => {
    if (!userId) throw new Error("Für Aufgaben wird ein angemeldetes Konto benötigt.");
    const duty = await addDuty(client, { ...input, ownerId: userId });
    commit(s => ({ ...s, duties: [duty, ...s.duties.filter(item => item.id !== duty.id)] }));
    return duty;
  };
  const toggleTask = async (id: string, done: boolean) => {
    await setDutyDone(client, id, done);
    commit(s => ({ ...s, duties: s.duties.map(d => d.id === id ? { ...d, done } : d) }));
  };
  const persistEnclosures = async (next: EnclosureSlot[]) => {
    if (!userId) throw new Error("Für die Unterbringung wird ein angemeldetes Konto benötigt.");
    await saveEnclosures(client, userId, next);
    commit(s => ({ ...s, profile: s.profile ? { ...s.profile, enclosures: next } : null }));
  };
  const assignEnclosure = async (caseCode: string, enclosureId: string) => {
    await persistEnclosures(assignWardToEnclosure(state.profile?.enclosures ?? [], caseCode, enclosureId));
  };
  const requireManagedAnimal = (animalId: string) => {
    const animal = state.animals.find(item => item.id === animalId);
    if (!animal || !canManageAnimal(auth, animal, state.shelter?.id)) {
      throw new Error("Du darfst diese Tierakte nicht bearbeiten.");
    }
    return animal;
  };
  const setAnimalStatus = async (animalId: string, status: "available" | "under_review" | "withdrawn") => {
    requireManagedAnimal(animalId);
    const { error } = await client.from("ward_listings").update({ status }).eq("id", animalId).select("id").single();
    if (error) throw error;
    commit(s => ({ ...s, animals: s.animals.map(a => a.id === animalId ? { ...a, status } : a) }));
  };
  /** Owns photo upload, the record write and the cache patch; returns the saved id.
   * The appended row is the real database row, not a fabricated draft. */
  const saveAnimal = async (payload: WardInsert, files: File[], animalId?: string): Promise<string> => {
    if (!userId) throw new Error("Für die Aufnahme wird ein angemeldetes Konto benötigt.");
    if (animalId) requireManagedAnimal(animalId);
    else if (!canCreateAnimal(auth)) throw new Error("Für die Aufnahme fehlt ein freigegebener Zugang oder eine Zuständigkeit.");
    const uploaded: string[] = [];
    try {
      for (const file of files) {
        const image = await sniffImage(file);
        if (!image) throw new Error(`${file.name}: Bitte ein unterstütztes Bild bis 10 MB auswählen.`);
        const path = `${userId}/${uploadId()}.${image.ext}`;
        const { error } = await client.storage.from("ward-images").upload(path, file, { contentType: image.mime, upsert: false });
        if (error) throw error;
        uploaded.push(path);
      }
      const row = { ...payload, images: [...(payload.images ?? []), ...uploaded] };
      if (animalId) {
        const { data, error } = await client.from("ward_listings").update(row).eq("id", animalId).select("*").single();
        if (error) throw error;
        commit(s => ({ ...s, animals: s.animals.map(a => a.id === animalId ? { ...a, ...(data as WardRow) } : a) }));
        return data.id;
      }
      const { data, error } = await client.from("ward_listings").insert({ ...row, owner_id: userId, shelter_id: auth.isEinrichtung ? state.shelter?.id ?? null : null }).select("*").single();
      if (error) throw error;
      commit(s => ({ ...s, animals: [...s.animals.filter(animal => animal.id !== data.id), { ...(data as WardRow), owned: true }] }));
      return data.id;
    } catch (error) {
      if (uploaded.length) await client.storage.from("ward-images").remove(uploaded).catch(() => {});
      throw error;
    }
  };
  const assignOwner = async (animalId: string, ownerId: string) => {
    const animal = requireManagedAnimal(animalId);
    if (!canAssignAnimal(auth, animal, state.shelter?.id)) throw new Error("Eine direkte Zuweisung ist für deine Rolle nicht verfügbar.");
    const { error } = await client.from("ward_listings").update({ owner_id: ownerId }).eq("id", animalId).select("id").single();
    if (error) throw error;
    reload();
  };
  const decideInterest = async (id: string, status: "matched" | "declined") => {
    await setInterestStatus(client, id, status);
    reload();
  };
  const respondToRequest = async (id: string, accept: boolean) => {
    const result = await respondToWardAssignmentRequest(client, id, accept);
    reload();
    return result;
  };
  const readMessages = async (ids: string[]) => {
    await markMessagesRead(client, ids);
    commit(s => ({ ...s, unread: Math.max(0, s.unread - new Set(ids).size) }));
  };

  return { ...state, refreshError, reload, saveTask, toggleTask, persistEnclosures, assignEnclosure, setAnimalStatus, saveAnimal, assignOwner, decideInterest, respondToRequest, readMessages, auth };
}
export type WorkspaceData = ReturnType<typeof useWorkspaceData>;

const WorkspaceDataContext = createContext<WorkspaceData | null>(null);
/** Mounted once in WorkspaceShell so the desk and the Meldungsbrett share one store. */
export function WorkspaceDataProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  return <WorkspaceDataSession key={`${auth.user?.id ?? ""}:${auth.role}:${auth.region ?? ""}`}>{children}</WorkspaceDataSession>;
}
function WorkspaceDataSession({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const data = useWorkspaceData(pathname);
  return <WorkspaceDataContext.Provider value={data}>{children}</WorkspaceDataContext.Provider>;
}
export function useWorkspace(): WorkspaceData {
  const data = useContext(WorkspaceDataContext);
  if (!data) throw new Error("useWorkspace requires a WorkspaceDataProvider");
  return data;
}

/** A shelter keeps managing its animals even after they move to a sentinel. */
export function managesAnimal(data: WorkspaceData, animal: WorkspaceAnimal): boolean {
  return canManageAnimal(data.auth, animal, data.shelter?.id);
}
