-- Example data for ONE existing Clerk account. Run after migrations 00001–00047
-- in a disposable Supabase project or SQL editor session with service privileges.
-- Replace the ID below. The script refuses to run for a missing profile.
-- Re-running adds no duplicate wards, enclosures, duties, logs, or documents.
-- It never grants a role or changes custody of existing animals.
begin;
do $seed$
declare
  v_owner text := 'REPLACE_WITH_CLERK_USER_ID';
  v_region text;
  v_ward uuid;
  v_second uuid;
  v_time timestamptz;
  v_hash text;
begin
  if v_owner = 'REPLACE_WITH_CLERK_USER_ID' or not exists (select 1 from public.profiles where id = v_owner) then
    raise exception 'Set v_owner to an existing Clerk profile ID before seeding';
  end if;
  select coalesce(nullif(region, ''), 'Berlin') into v_region from public.profiles where id = v_owner;

  insert into public.ward_listings (owner_id, case_code, common_name, scientific_name, region, background, care_requirements, space_requirements, urgency, status, quarantine_status, origin_context)
  values (v_owner, 'EX-SEED-TERRA-01', 'Bartagame Mara', 'Pogona vitticeps', v_region, 'Beispieltier für die Arbeitsansicht.', 'Temperatur und Fütterung täglich prüfen.', 'Terrarium mit Sonnenplatz.', 'standard', 'under_review', 'quarantine_safe', 'Übernahme aus privater Haltung')
  on conflict (case_code) do nothing;
  select id into v_ward from public.ward_listings where case_code = 'EX-SEED-TERRA-01' and owner_id = v_owner;
  if v_ward is null then raise exception 'EX-SEED-TERRA-01 belongs to another account'; end if;

  insert into public.ward_listings (owner_id, case_code, common_name, scientific_name, region, background, care_requirements, space_requirements, urgency, status, quarantine_status, origin_context)
  values (v_owner, 'EX-SEED-TERRA-02', 'Königspython Nox', 'Python regius', v_region, 'Zweite Beispielakte für die Tierauswahl.', 'Temperatur und Luftfeuchte dokumentieren.', 'Terrarium mit Verstecken.', 'standard', 'available', 'quarantine_safe', 'Übergabe durch Auffangstation')
  on conflict (case_code) do nothing;
  select id into v_second from public.ward_listings where case_code = 'EX-SEED-TERRA-02' and owner_id = v_owner;
  if v_second is null then raise exception 'EX-SEED-TERRA-02 belongs to another account'; end if;

  update public.profiles
    set enclosures = enclosures || jsonb_build_array(jsonb_build_object('id','EX-T-01','type','Terrarium-Trocken','sizeCm','120 × 60 × 60','status','belegt','occupiedBy','EX-SEED-TERRA-01'))
    where id = v_owner and not exists (select 1 from jsonb_array_elements(enclosures) e where e->>'id' = 'EX-T-01');

  insert into public.duties (owner_id, case_code, title, category, priority, due_at)
    select v_owner, 'EX-SEED-TERRA-01', 'Temperatur prüfen', 'Klima', 'normal', now() + interval '1 day'
    where not exists (select 1 from public.duties where owner_id=v_owner and case_code='EX-SEED-TERRA-01' and title='Temperatur prüfen');

  if not exists (select 1 from public.care_logs where ward_id = v_ward) then
    v_time := now();
    v_hash := 'H-' || upper(substr(encode(digest(concat_ws('|', v_ward::text, 'Beobachtung', 'Tier aufmerksam, Sonnenplatz genutzt.', 'Verhalten seit gestern unverändert; Haltungsbedingungen im Routinecheck geprüft.', 'ExoGuard Beispieldaten', v_time::text, ''), 'sha256'), 'hex'), 1, 32));
    insert into public.care_logs (ward_id, author_id, author_name, type, note, rationale, metrics, hash, created_at)
      values (v_ward, v_owner, 'ExoGuard Beispieldaten', 'Beobachtung', 'Tier aufmerksam, Sonnenplatz genutzt.', 'Verhalten seit gestern unverändert; Haltungsbedingungen im Routinecheck geprüft.', '{}'::jsonb, v_hash, v_time);
  end if;

  insert into public.document_archive (owner_id, template_id, title, scope, status, ward_id, animal_ids, reference, data)
    select v_owner, 'tier-stammblatt', 'Stammdatenblatt Mara', 'animal', 'draft', v_ward, array[v_ward], 'EX-SEED-TERRA-01',
      jsonb_build_object('values', jsonb_build_object('localId', 'EX-SEED-TERRA-01', 'notes', 'Beispieldokument – Angaben fachlich prüfen'), 'animals', jsonb_build_array(jsonb_build_object('id', v_ward, 'caseCode', 'EX-SEED-TERRA-01', 'name', 'Bartagame Mara', 'species', 'Pogona vitticeps')))
    where not exists (select 1 from public.document_archive where owner_id=v_owner and ward_id=v_ward and reference='EX-SEED-TERRA-01');
end $seed$;
commit;
