-- Persistent document archive. Every saved state is an immutable revision;
-- the newest row per root_id is the current version. Documents never change
-- ownership, custody or legal effect.
create table if not exists public.document_archive (
  id uuid primary key default gen_random_uuid(),
  root_id uuid not null default gen_random_uuid(),
  owner_id text not null,
  template_id text not null,
  title text not null,
  scope text not null default 'animal',
  status text not null default 'draft',
  version integer not null default 1,
  ward_id uuid references public.ward_listings(id) on delete set null,
  case_file_id uuid references public.case_files(id) on delete set null,
  animal_ids uuid[] not null default '{}',
  reference text,
  recipient text,
  legal_basis text,
  data jsonb not null default '{}'::jsonb,
  supersedes_id uuid references public.document_archive(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint document_archive_scope check (scope in ('animal','case','organization','register')),
  constraint document_archive_status check (status in ('draft','ready','final','archived')),
  constraint document_archive_version_unique unique (root_id, version)
);
create index if not exists document_archive_owner_idx on public.document_archive(owner_id, created_at desc);
create index if not exists document_archive_root_idx on public.document_archive(root_id, version desc);
create index if not exists document_archive_ward_idx on public.document_archive(ward_id);

alter table public.document_archive enable row level security;

drop policy if exists "Documents: owner select" on public.document_archive;
create policy "Documents: owner select"
  on public.document_archive for select to authenticated
  using (owner_id = public.current_clerk_user_id());

drop policy if exists "Documents: owner insert" on public.document_archive;
create policy "Documents: owner insert"
  on public.document_archive for insert to authenticated
  with check (owner_id = public.current_clerk_user_id());

drop policy if exists "Documents: owner update" on public.document_archive;
create policy "Documents: owner update"
  on public.document_archive for update to authenticated
  using (owner_id = public.current_clerk_user_id())
  with check (owner_id = public.current_clerk_user_id());

drop policy if exists "Documents: owner delete" on public.document_archive;
create policy "Documents: owner delete"
  on public.document_archive for delete to authenticated
  using (owner_id = public.current_clerk_user_id());

-- Server-side version chain. A new revision may only supersede the caller's
-- own document, and referenced animals/cases must be visible to the caller.
create or replace function public.archive_document(
  p_template_id text,
  p_title text,
  p_scope text,
  p_status text,
  p_ward_id uuid default null,
  p_case_file_id uuid default null,
  p_animal_ids uuid[] default '{}'::uuid[],
  p_reference text default null,
  p_recipient text default null,
  p_legal_basis text default null,
  p_data jsonb default '{}'::jsonb,
  p_supersedes_id uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner text := public.current_clerk_user_id();
  v_root uuid;
  v_version integer := 1;
begin
  if nullif(trim(p_template_id), '') is null or nullif(trim(p_title), '') is null then
    raise exception 'Vorlage und Titel sind erforderlich';
  end if;
  if p_scope not in ('animal', 'case', 'organization', 'register') then
    raise exception 'Unbekannter Dokumentbereich';
  end if;
  if p_status not in ('draft', 'ready', 'final', 'archived') then
    raise exception 'Unbekannter Dokumentstatus';
  end if;
  if p_ward_id is not null and not exists (select 1 from public.ward_listings where id = p_ward_id) then
    raise exception 'Tierakte nicht zugänglich';
  end if;
  if p_case_file_id is not null and not exists (select 1 from public.case_files where id = p_case_file_id) then
    raise exception 'Fallakte nicht zugänglich';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_animal_ids, '{}'::uuid[])) as animal(id)
    where not exists (select 1 from public.ward_listings where id = animal.id)
  ) then
    raise exception 'Tierakte nicht zugänglich';
  end if;
  if p_supersedes_id is not null then
    select root_id, version + 1 into v_root, v_version
      from public.document_archive
     where id = p_supersedes_id and owner_id = v_owner;
    if v_root is null then
      raise exception 'Vorherige Dokumentversion nicht zugänglich';
    end if;
  else
    v_root := gen_random_uuid();
  end if;
  insert into public.document_archive(
    root_id, owner_id, template_id, title, scope, status, version, ward_id,
    case_file_id, animal_ids, reference, recipient, legal_basis, data, supersedes_id
  ) values (
    v_root, v_owner, trim(p_template_id), trim(p_title), p_scope, p_status,
    v_version, p_ward_id, p_case_file_id, coalesce(p_animal_ids, '{}'::uuid[]),
    nullif(trim(p_reference), ''), nullif(trim(p_recipient), ''),
    nullif(trim(p_legal_basis), ''), coalesce(p_data, '{}'::jsonb), p_supersedes_id
  );
  return (select id from public.document_archive
           where root_id = v_root and version = v_version and owner_id = v_owner
           order by created_at desc limit 1);
end $$;

revoke all on function public.archive_document(text,text,text,text,uuid,uuid,uuid[],text,text,text,jsonb,uuid) from public;
grant execute on function public.archive_document(text,text,text,text,uuid,uuid,uuid[],text,text,text,jsonb,uuid) to authenticated;
grant select, insert, update, delete on public.document_archive to authenticated;
revoke all on public.document_archive from anon;
