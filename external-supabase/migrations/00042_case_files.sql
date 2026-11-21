-- One operational case may contain several individually identified animals.
-- A case file records shared facts; it never changes ownership or legal custody.
create table if not exists public.case_files (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  reference text not null,
  title text not null,
  authority_name text,
  authority_reference text,
  event_date date,
  event_location text,
  shared_origin text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, reference)
);
create table if not exists public.case_file_wards (
  case_file_id uuid not null references public.case_files(id) on delete cascade,
  ward_id uuid not null references public.ward_listings(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (case_file_id, ward_id)
);
create index if not exists case_file_wards_ward_idx on public.case_file_wards(ward_id);
alter table public.case_files enable row level security;
alter table public.case_file_wards enable row level security;
-- Table grants are separate from RLS. Without them the invoker RPC fails with
-- "permission denied" before any policy is evaluated.
grant select, insert, update on public.case_files to authenticated;
grant select, insert, delete on public.case_file_wards to authenticated;
revoke all on public.case_files, public.case_file_wards from anon;
-- Idempotent: this file may be re-run after a partial attempt or an earlier
-- version recorded the policies without recording the migration.
drop policy if exists "Case files: owner read" on public.case_files;
drop policy if exists "Case files: owner create" on public.case_files;
drop policy if exists "Case files: owner update" on public.case_files;
drop policy if exists "Case membership: owner read" on public.case_file_wards;
drop policy if exists "Case membership: owned animal add" on public.case_file_wards;
drop policy if exists "Case membership: owner remove" on public.case_file_wards;
create policy "Case files: owner read" on public.case_files for select to authenticated using (owner_id = public.current_clerk_user_id());
create policy "Case files: owner create" on public.case_files for insert to authenticated with check (owner_id = public.current_clerk_user_id());
create policy "Case files: owner update" on public.case_files for update to authenticated using (owner_id = public.current_clerk_user_id()) with check (owner_id = public.current_clerk_user_id());
create policy "Case membership: owner read" on public.case_file_wards for select to authenticated using (exists (select 1 from public.case_files f where f.id = case_file_id and f.owner_id = public.current_clerk_user_id()));
create policy "Case membership: owned animal add" on public.case_file_wards for insert to authenticated with check (
  exists (select 1 from public.case_files f where f.id = case_file_id and f.owner_id = public.current_clerk_user_id())
  and exists (select 1 from public.ward_listings w where w.id = ward_id and w.owner_id = public.current_clerk_user_id())
);
create policy "Case membership: owner remove" on public.case_file_wards for delete to authenticated using (exists (select 1 from public.case_files f where f.id = case_file_id and f.owner_id = public.current_clerk_user_id()));
-- Atomic creation: a failed membership must not leave a half-created case.
create or replace function public.create_case_file(
  p_reference text,p_title text,p_ward_ids uuid[],p_authority_name text default null,
  p_authority_reference text default null,p_event_date date default null,p_event_location text default null,
  p_shared_origin text default null,p_notes text default null
) returns uuid language plpgsql security invoker set search_path=public as $$
declare v_id uuid;
begin
  if nullif(trim(p_reference),'') is null or nullif(trim(p_title),'') is null then raise exception 'Fallnummer und Titel sind erforderlich'; end if;
  insert into public.case_files(owner_id,reference,title,authority_name,authority_reference,event_date,event_location,shared_origin,notes)
  values(public.current_clerk_user_id(),trim(p_reference),trim(p_title),nullif(trim(p_authority_name),''),nullif(trim(p_authority_reference),''),p_event_date,nullif(trim(p_event_location),''),nullif(trim(p_shared_origin),''),nullif(trim(p_notes),'')) returning id into v_id;
  insert into public.case_file_wards(case_file_id,ward_id) select v_id, distinct_id from (select distinct unnest(p_ward_ids) as distinct_id) x;
  return v_id;
end $$;
revoke all on function public.create_case_file(text,text,uuid[],text,text,date,text,text,text) from public;
grant execute on function public.create_case_file(text,text,uuid[],text,text,date,text,text,text) to authenticated;
