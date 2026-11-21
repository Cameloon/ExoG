import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
export type CaseFile = { id:string; owner_id:string; reference:string; title:string; authority_name:string|null; authority_reference:string|null; event_date:string|null; event_location:string|null; shared_origin:string|null; notes:string|null; created_at:string };
export type CaseFileWithAnimals = CaseFile & { wardIds:string[] };
const db=(client:SupabaseClient<Database>)=>client as unknown as SupabaseClient;
export async function fetchCaseFiles(client:SupabaseClient<Database>,ownerId:string):Promise<CaseFileWithAnimals[]>{
  const {data,error}=await db(client).from("case_files").select("*").eq("owner_id",ownerId).order("created_at",{ascending:false});
  if(error)throw error;
  const files=(data??[]) as CaseFile[];
  if(!files.length)return [];
  const links=await db(client).from("case_file_wards").select("case_file_id,ward_id").in("case_file_id",files.map(f=>f.id));
  if(links.error)throw links.error;
  return files.map(f=>({...f,wardIds:(links.data??[]).filter(r=>r.case_file_id===f.id).map(r=>r.ward_id as string)}));
}
export async function createCaseFile(client:SupabaseClient<Database>,input:{ownerId:string;reference:string;title:string;wardIds:string[];authorityName?:string;authorityReference?:string;eventDate?:string;eventLocation?:string;sharedOrigin?:string;notes?:string}):Promise<CaseFileWithAnimals>{
  const {data:id,error}=await db(client).rpc("create_case_file",{p_reference:input.reference.trim(),p_title:input.title.trim(),p_ward_ids:input.wardIds,p_authority_name:input.authorityName?.trim()||null,p_authority_reference:input.authorityReference?.trim()||null,p_event_date:input.eventDate||null,p_event_location:input.eventLocation?.trim()||null,p_shared_origin:input.sharedOrigin?.trim()||null,p_notes:input.notes?.trim()||null});
  if(error)throw error;
  const {data,error:readError}=await db(client).from("case_files").select("*").eq("id",id).single();
  if(readError)throw readError;
  return {...data as CaseFile,wardIds:input.wardIds};
}
export async function addAnimalToCaseFile(client:SupabaseClient<Database>,caseId:string,wardId:string){const {error}=await db(client).from("case_file_wards").insert({case_file_id:caseId,ward_id:wardId});if(error)throw error;}
export async function removeAnimalFromCaseFile(client:SupabaseClient<Database>,caseId:string,wardId:string){const {error}=await db(client).from("case_file_wards").delete().eq("case_file_id",caseId).eq("ward_id",wardId);if(error)throw error;}
