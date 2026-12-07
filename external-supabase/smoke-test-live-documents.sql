-- Live smoke test for shared case files (00042), the versioned document
-- archive (00043), case-file grants (00044), and integrity (00046/00047). Run in the Supabase
-- SQL Editor after those migrations.
-- Everything runs in one transaction and is rolled back: no live records remain.
-- Requires at least one ward_listings row; its owner is used with simulated JWT.

begin;

do $$
declare
  v_owner text;
  v_ward uuid;
begin
  select owner_id, id into v_owner, v_ward
  from public.ward_listings
  order by created_at
  limit 1;

  if v_ward is null then
    raise exception 'SMOKE: keine Tierakte vorhanden; zuerst ein Tier anlegen';
  end if;

  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', v_owner, 'app_role', 'shelter')::text,
    true
  );
end $$;

set local role authenticated;

do $$
declare
  v_ward uuid;
  v_case uuid;
  v_doc uuid;
  v_next uuid;
  v_version integer;
  v_reference text := 'SMOKE-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
begin
  select id into v_ward from public.ward_listings order by created_at limit 1;
  if v_ward is null then
    raise exception 'SMOKE: Tierakte für das simulierte JWT nicht sichtbar';
  end if;

  v_case := public.create_case_file(v_reference, 'Live-Smoke gemeinsame Fallakte', array[v_ward]);
  if not exists (
    select 1 from public.case_file_wards
    where case_file_id = v_case and ward_id = v_ward
  ) then
    raise exception 'SMOKE: Fallmitglied fehlt';
  end if;

  v_doc := public.archive_document(
    'tier-stammblatt', 'Live-Smoke Stammblatt', 'animal', 'draft',
    v_ward, null, array[v_ward], 'SMOKE-DOC', 'Testbehörde',
    '§ 2 TierSchG', '{"values":{"probe":"ok"}}'::jsonb
  );
  v_next := public.archive_document(
    'tier-stammblatt', 'Live-Smoke Stammblatt', 'animal', 'ready',
    v_ward, null, array[v_ward], 'SMOKE-DOC', 'Testbehörde',
    '§ 2 TierSchG', '{"values":{"probe":"ok"}}'::jsonb, v_doc
  );

  select version into v_version from public.document_archive where id = v_next;
  if v_version <> 2 then
    raise exception 'SMOKE: Versionskette falsch (%). Erwartet: 2', v_version;
  end if;

  begin
    perform public.archive_document(
      'fremde-vorlage', 'Unzulässige Revision', 'animal', 'draft',
      v_ward, null, array[v_ward], null, null, null, '{}'::jsonb, v_next
    );
    raise exception 'SMOKE: Fremde Vorlage als Revision akzeptiert';
  exception when check_violation then null;
  end;
  begin
    perform public.archive_document(
      'tier-stammblatt', 'Unzulässiger Kontext', 'animal', 'draft',
      v_ward, null, '{}'::uuid[], null, null, null, '{}'::jsonb, v_next
    );
    raise exception 'SMOKE: Geänderte Tiermenge als Revision akzeptiert';
  exception when check_violation then null;
  end;
  begin
    update public.document_archive set status = 'final' where id = v_next;
    raise exception 'SMOKE: Archivversion direkt geändert';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.append_care_log(v_ward, 'Smoke', 'Klima', '', '', '{"tempC":999}'::jsonb);
    raise exception 'SMOKE: Leerer Pflegeeintrag akzeptiert';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.append_care_log(
      v_ward, 'Smoke', 'Klima', 'Temperatur geprüft',
      'Temperatur am Thermostat korrigiert und stabil.', '{"tempC":999}'::jsonb
    );
    raise exception 'SMOKE: Unzulässiger Messwert akzeptiert';
  exception when invalid_parameter_value then null;
  end;
  perform public.append_care_log(
    v_ward, 'Smoke', 'Klima', 'Temperatur geprüft',
    'Temperatur am Thermostat korrigiert und stabil.', '{"tempC":28.5}'::jsonb
  );

  raise notice 'SMOKE ok: Tier %, Fallakte %, Dokumentversion %', v_ward, v_case, v_version;
end $$;

-- A different subject must not see the transaction's case or archive rows.
do $$
begin
  perform set_config('request.jwt.claims', '{"sub":"smoke-test-other-user","app_role":"shelter"}', true);
end $$;

do $$
begin
  if exists (select 1 from public.case_files where reference like 'SMOKE-%') then
    raise exception 'SMOKE: Fallakte für fremdes Konto sichtbar';
  end if;
  if exists (select 1 from public.document_archive where reference = 'SMOKE-DOC') then
    raise exception 'SMOKE: Dokument für fremdes Konto sichtbar';
  end if;
  raise notice 'SMOKE ok: Fremdkonto sieht weder Fallakte noch Archiv';
end $$;

select 'ok' as result;

rollback;
