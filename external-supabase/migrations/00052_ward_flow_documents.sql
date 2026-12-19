-- A Ward mutation and its reviewable document drafts commit together.
create table if not exists public.ward_flow_events (
  id uuid primary key default gen_random_uuid(),
  ward_id uuid references public.ward_listings(id) on delete set null,
  kind text not null check (kind in ('baseline', 'created', 'origin_changed', 'responsibility_changed', 'station_changed', 'custody_changed', 'status_changed', 'quarantine_changed')),
  actor_id text,
  actor_name text not null,
  owner_before text,
  owner_after text not null,
  details jsonb not null,
  occurred_at timestamptz not null default now()
);
create index if not exists ward_flow_events_ward_time on public.ward_flow_events(ward_id, occurred_at desc);
create index if not exists ward_flow_events_owner_before on public.ward_flow_events(owner_before, occurred_at desc);
create index if not exists ward_flow_events_owner_after on public.ward_flow_events(owner_after, occurred_at desc);
alter table public.ward_flow_events enable row level security;
revoke all on public.ward_flow_events from anon, authenticated;
grant select on public.ward_flow_events to authenticated;
drop policy if exists "Ward flow: participants read" on public.ward_flow_events;
create policy "Ward flow: participants read" on public.ward_flow_events for select to authenticated
  using (actor_id = public.current_clerk_user_id()
    or owner_before = public.current_clerk_user_id() or owner_after = public.current_clerk_user_id()
    or exists (select 1 from public.ward_listings w where w.id = ward_id and w.owner_id = public.current_clerk_user_id())
    or public.has_role(public.current_clerk_user_id(), 'admin'));

create or replace function public.ward_flow_holder_name(p_owner text)
returns text language sql stable security definer set search_path = pg_catalog, public as $$
  select coalesce(
    (select nullif(trim(display_name), '') from public.profiles where id = p_owner),
    (select nullif(trim(full_name), '') from public.sentinel_applications where user_id = p_owner and status = 'approved' order by created_at desc limit 1),
    (select nullif(trim(name), '') from public.shelters where owner_id = p_owner order by created_at desc limit 1),
    p_owner
  );
$$;
revoke all on function public.ward_flow_holder_name(text) from public, anon, authenticated;

create or replace function public.create_ward_flow_draft(
  p_event_id uuid, p_owner text, p_ward public.ward_listings,
  p_template text, p_values jsonb, p_recipient text default ''
) returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_title text;
  v_animal jsonb;
  v_missing jsonb := '[]'::jsonb;
  v_holder text;
begin
  if p_owner is null or p_owner = 'deleted' then return; end if;
  v_title := case p_template
    when 'tier-wardflow' then 'Ward-Verlaufsbericht'
    when 'tier-aufnahme' then 'Aufnahme / Abgabe'
    when 'tier-abgabe' then 'Abgabe-, Rückgabe- oder Vermittlungsakte'
    when 'tier-herkunft' then 'Herkunftsnachweis / Legalitätsnachweis'
    when 'tier-verwahrstatus' then 'Eigentums- und Verwahrstatusblatt'
    when 'tier-quarantaene' then 'Quarantäne- und Beobachtungsblatt'
    else null end;
  if v_title is null then raise exception 'Unknown Ward-flow template: %', p_template; end if;
  v_holder := public.ward_flow_holder_name(p_owner);
  v_animal := jsonb_build_object(
    'id', p_ward.id, 'caseCode', p_ward.case_code, 'name', p_ward.common_name,
    'species', coalesce(p_ward.scientific_name, ''), 'listing', coalesce(p_ward.cites_listing, ''),
    'sex', coalesce(p_ward.sex, ''), 'age', coalesce(p_ward.age_estimate, ''),
    'size', coalesce(p_ward.size_estimate, ''), 'region', coalesce(p_ward.region, ''),
    'statusKind', p_ward.status::text, 'intakeKind', p_ward.intake_type,
    'custodyKind', case when p_ward.legal_custody then 'authority' else 'not_recorded' end,
    'quarantineKind', p_ward.quarantine_status::text,
    'status', case p_ward.status when 'available' then 'Verfügbar' when 'under_review' then 'In Prüfung' when 'placed' then 'Platziert' else 'Zurückgezogen' end,
    'intake', case p_ward.intake_type when 'confiscated' then 'Beschlagnahmung / Sicherstellung' when 'found' then 'Fundtier' when 'surrendered' then 'Abgabe durch Halter:in' when 'transferred' then 'Übernahme von anderer Stelle' else 'Aufnahmegrund ungeklärt' end,
    'custody', case when p_ward.legal_custody then 'Behördliche Verwahrung dokumentiert' else 'Verwahrung nicht als behördlich erfasst' end,
    'quarantine', case p_ward.quarantine_status when 'in_quarantine' then 'In Quarantäne' when 'suspected' then 'Verdacht / erkrankt' when 'quarantine_safe' then 'Quarantäne-Safe dokumentiert' else 'Quarantänestatus ungeklärt' end,
    'origin', coalesce(p_ward.origin_context, ''), 'care', p_ward.care_requirements,
    'housing', p_ward.space_requirements, 'holder', v_holder,
    'createdAt', p_ward.created_at, 'updatedAt', p_ward.updated_at
  );
  if p_template = 'tier-aufnahme' and coalesce(p_values->>'sourceName', '') = '' then
    v_missing := '["Übergebende Stelle / Person"]'::jsonb;
  elsif p_template = 'tier-abgabe' then
    if coalesce(p_values->>'recipientName', '') = '' then
      v_missing := v_missing || '["Empfänger:in / neue Halter:in"]'::jsonb;
    end if;
    if coalesce(p_values->>'legalRelease', '') = '' then
      v_missing := v_missing || '["Rechtliche Freigabe / Grundlage"]'::jsonb;
    end if;
  elsif p_template = 'tier-herkunft' then
    v_missing := '["Nachweisstatus und Originalbelege prüfen"]'::jsonb;
  end if;
  insert into public.document_archive (
    owner_id, template_id, title, scope, status, ward_id, animal_ids,
    reference, recipient, legal_basis, data
  ) values (
    p_owner, p_template, v_title, 'animal', 'draft', p_ward.id, array[p_ward.id],
    p_ward.case_code, nullif(p_recipient, ''), 'Interne Verlaufsdokumentation',
    jsonb_build_object(
      'schema', 'exoguard.document/1.0', 'templateId', p_template,
      'templateTitle', v_title, 'status', 'Entwurf', 'reference', p_ward.case_code,
      'recipient', p_recipient, 'legalBasis', 'Interne Verlaufsdokumentation',
      'organization', jsonb_build_object('name', v_holder, 'region', coalesce(p_ward.region, ''), 'address', '', 'phone', '', 'email', ''),
      'animals', jsonb_build_array(v_animal), 'caseFile', null,
      'values', p_values, 'generatedAt', now(), 'missingFields', v_missing,
      'workflowEventId', p_event_id,
      'legalNotice', 'Automatisch erzeugter Entwurf. Angaben, Nachweise, Freigaben und Unterschriften vor Weitergabe prüfen.'
    )
  );
end;
$$;
revoke all on function public.create_ward_flow_draft(uuid,text,public.ward_listings,text,jsonb,text) from public, anon, authenticated;

create or replace function public.emit_ward_flow_event(
  p_kind text, p_before public.ward_listings, p_after public.ward_listings
) returns void language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_id uuid;
  v_actor text := public.current_clerk_user_id();
  v_actor_name text;
  v_before_name text;
  v_after_name text;
  v_creator_name text;
  v_station_name text;
  v_label text;
  v_values jsonb;
begin
  if p_after.owner_id = 'deleted' then return; end if;
  v_actor_name := coalesce(public.ward_flow_holder_name(v_actor), 'System');
  v_before_name := public.ward_flow_holder_name(p_before.owner_id);
  v_after_name := public.ward_flow_holder_name(p_after.owner_id);
  select name into v_station_name from public.shelters where id = p_after.shelter_id;
  select details->>'createdBy' into v_creator_name from public.ward_flow_events
    where ward_id = p_after.id and kind in ('created', 'baseline') order by occurred_at, id limit 1;
  v_creator_name := coalesce(v_creator_name, v_actor_name);
  v_label := case p_kind
    when 'created' then 'Tierakte angelegt / Aufnahme erfasst'
    when 'origin_changed' then 'Herkunft oder Aufnahmegrund geändert'
    when 'responsibility_changed' then 'Zuständige Stelle gewechselt'
    when 'station_changed' then 'Einrichtung / Station gewechselt'
    when 'custody_changed' then 'Verwahrstatus geändert'
    when 'status_changed' then 'Tierstatus geändert'
    when 'quarantine_changed' then 'Quarantänestatus geändert'
    else null end;
  if v_label is null then raise exception 'Unknown Ward-flow event: %', p_kind; end if;
  v_values := jsonb_build_object(
    'eventType', v_label, 'eventDate', current_date::text, 'recordedBy', v_actor_name,
    'createdBy', v_creator_name, 'createdAt', p_after.created_at::date::text,
    'origin', coalesce(p_after.origin_context, ''),
    'previousHolder', coalesce(v_before_name, ''), 'currentHolder', v_after_name,
    'destination', case when p_kind = 'responsibility_changed' then v_after_name when p_kind = 'station_changed' then coalesce(v_station_name, 'Keine Einrichtung zugeordnet') else '' end,
    'statusChange', case when p_kind = 'status_changed' then coalesce(p_before.status::text, '') || ' → ' || p_after.status::text else '' end,
    'notes', case when p_kind = 'responsibility_changed' then 'Wechsel der Zuständigkeit/Obhut; kein Nachweis eines Eigentumswechsels.' else '' end
  );
  insert into public.ward_flow_events (ward_id, kind, actor_id, actor_name, owner_before, owner_after, details)
    values (p_after.id, p_kind, v_actor, v_actor_name, p_before.owner_id, p_after.owner_id, v_values)
    returning id into v_id;

  perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-wardflow', v_values);
  if v_actor is not null and v_actor <> p_after.owner_id and v_actor is distinct from p_before.owner_id then
    perform public.create_ward_flow_draft(v_id, v_actor, p_after, 'tier-wardflow', v_values);
  end if;
  if p_kind = 'responsibility_changed' then
    perform public.create_ward_flow_draft(v_id, p_before.owner_id, p_before, 'tier-wardflow', v_values);
    perform public.create_ward_flow_draft(v_id, p_before.owner_id, p_before, 'tier-abgabe',
      jsonb_build_object('recipientName', v_after_name, 'handoverAt', current_date::text, 'legalRelease', ''), v_after_name);
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-aufnahme',
      jsonb_build_object('sourceName', v_before_name, 'documentDate', current_date::text), v_before_name);
  elsif p_kind = 'created' then
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-aufnahme',
      jsonb_build_object('sourceName', coalesce(p_after.origin_context, ''), 'documentDate', current_date::text));
  elsif p_kind = 'status_changed' and p_after.status = 'placed' then
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-abgabe',
      jsonb_build_object('recipientName', '', 'handoverAt', current_date::text, 'legalRelease', ''));
  elsif p_kind = 'custody_changed' then
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-verwahrstatus',
      jsonb_build_object('legalStatus', case when p_after.legal_custody then 'Behördliche Verwahrung' else 'Ungeklärt' end));
  elsif p_kind = 'quarantine_changed' then
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-quarantaene',
      jsonb_build_object('startDate', current_date::text, 'observations', 'Quarantänestatus: ' || p_after.quarantine_status::text));
  end if;
  if p_kind in ('created', 'origin_changed') and nullif(trim(p_after.origin_context), '') is not null then
    perform public.create_ward_flow_draft(v_id, p_after.owner_id, p_after, 'tier-herkunft',
      jsonb_build_object('sourceName', p_after.origin_context, 'acquiredAt', current_date::text));
  end if;
end;
$$;
revoke all on function public.emit_ward_flow_event(text,public.ward_listings,public.ward_listings) from public, anon, authenticated;

create or replace function public.record_ward_flow()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if tg_op = 'INSERT' then
    perform public.emit_ward_flow_event('created', null::public.ward_listings, new);
  else
    if new.owner_id is distinct from old.owner_id then
      perform public.emit_ward_flow_event('responsibility_changed', old, new);
    end if;
    if new.shelter_id is distinct from old.shelter_id then
      perform public.emit_ward_flow_event('station_changed', old, new);
    end if;
    if new.origin_context is distinct from old.origin_context or new.intake_type is distinct from old.intake_type then
      perform public.emit_ward_flow_event('origin_changed', old, new);
    end if;
    if new.legal_custody is distinct from old.legal_custody then
      perform public.emit_ward_flow_event('custody_changed', old, new);
    end if;
    if new.quarantine_status is distinct from old.quarantine_status then
      perform public.emit_ward_flow_event('quarantine_changed', old, new);
    end if;
    if new.status is distinct from old.status then
      perform public.emit_ward_flow_event('status_changed', old, new);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.record_ward_flow() from public, anon, authenticated;
drop trigger if exists ward_flow_record on public.ward_listings;
create trigger ward_flow_record after insert or update on public.ward_listings
  for each row execute function public.record_ward_flow();

-- Historical actions cannot be reconstructed. Record the known state once,
-- with an explicit unknown creator, so existing animals start with a draft.
do $$
declare
  v_ward public.ward_listings%rowtype;
  v_event uuid;
  v_values jsonb;
begin
  for v_ward in select * from public.ward_listings where owner_id <> 'deleted' loop
    if exists (select 1 from public.ward_flow_events where ward_id = v_ward.id) then continue; end if;
    v_values := jsonb_build_object(
      'eventType', 'Altbestand bei Aktivierung des Ward-Verlaufs',
      'eventDate', current_date::text, 'recordedBy', 'System',
      'createdBy', 'Nicht dokumentiert', 'createdAt', v_ward.created_at::date::text,
      'origin', coalesce(v_ward.origin_context, ''), 'previousHolder', '',
      'currentHolder', public.ward_flow_holder_name(v_ward.owner_id), 'destination', '',
      'statusChange', '', 'notes', 'Frühere Vorgänge und die anlegende Person konnten nicht nachträglich verifiziert werden.'
    );
    insert into public.ward_flow_events(ward_id, kind, actor_name, owner_after, details)
      values(v_ward.id, 'baseline', 'System', v_ward.owner_id, v_values) returning id into v_event;
    perform public.create_ward_flow_draft(v_event, v_ward.owner_id, v_ward, 'tier-wardflow', v_values);
  end loop;
end $$;
