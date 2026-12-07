create or replace function public.validate_document_archive_access()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  if nullif(trim(new.template_id), '') is null or nullif(trim(new.title), '') is null then
    raise exception 'Vorlage und Titel sind erforderlich' using errcode = '22023';
  end if;
  if new.ward_id is not null and not exists (select 1 from public.ward_listings where id = new.ward_id) then
    raise exception 'Tierakte nicht zugänglich' using errcode = '42501';
  end if;
  if new.case_file_id is not null and not exists (select 1 from public.case_files where id = new.case_file_id) then
    raise exception 'Fallakte nicht zugänglich' using errcode = '42501';
  end if;
  if new.animal_ids is null or exists (
    select 1 from unnest(new.animal_ids) as animal(id)
    where not exists (select 1 from public.ward_listings where id = animal.id)
  ) then
    raise exception 'Tierakte nicht zugänglich' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.guard_document_revision()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_parent public.document_archive%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.root_id::text, 47));
  if new.supersedes_id is null then
    if new.version is distinct from 1 or exists (
      select 1 from public.document_archive where root_id = new.root_id
    ) then
      raise exception 'Document root requires a new version-one chain' using errcode = '23514';
    end if;
  else
    select * into v_parent from public.document_archive where id = new.supersedes_id for share;
    if not found or v_parent.owner_id is distinct from new.owner_id then
      raise exception 'Vorherige Dokumentversion nicht zugänglich' using errcode = '42501';
    end if;
    if new.id = v_parent.id
      or new.root_id is distinct from v_parent.root_id
      or new.version is distinct from v_parent.version + 1
      or new.template_id is distinct from v_parent.template_id
      or new.scope is distinct from v_parent.scope
      or new.ward_id is distinct from v_parent.ward_id
      or new.case_file_id is distinct from v_parent.case_file_id
      or not (new.animal_ids @> v_parent.animal_ids and new.animal_ids <@ v_parent.animal_ids)
    then
      raise exception 'Document revision context does not match its parent' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.document_archive where root_id = v_parent.root_id and version > v_parent.version
    ) then
      raise exception 'Document revision parent is no longer current' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.validate_document_archive_access() from public;
revoke all on function public.guard_document_revision() from public;
drop trigger if exists document_archive_validate_access on public.document_archive;
create trigger document_archive_validate_access
  before insert on public.document_archive
  for each row execute function public.validate_document_archive_access();
drop trigger if exists document_archive_revision_integrity on public.document_archive;
create trigger document_archive_revision_integrity
  before insert on public.document_archive
  for each row execute function public.guard_document_revision();

revoke update on public.document_archive from authenticated;
drop policy if exists "Documents: owner update" on public.document_archive;
