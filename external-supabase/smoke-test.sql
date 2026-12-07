-- Migration smoke test — run in Supabase SQL Editor after each migration
-- batch. Every query must return "ok"; anything else = schema drift.
-- Some older checks intentionally return 0 rows when they pass (they list
-- forbidden conditions). Only explicit FAIL values or unexpected rows are
-- problems. The labeled workflow/column checks at the end must say "ok".
-- (ponytail: one file, paste-and-run, no CLI runner needed.)

-- 1) Expected tables exist
select 'ok' as result
where to_regclass('public.profiles') is not null
  and to_regclass('public.user_roles') is not null
  and to_regclass('public.sentinel_applications') is not null
  and to_regclass('public.application_documents') is not null
  and to_regclass('public.ward_listings') is not null
  and to_regclass('public.ward_interest') is not null
   and to_regclass('public.shelters') is not null
   and to_regclass('public.sentinel_shelter_requests') is not null
   and to_regclass('public.authority_ward_assignment_requests') is not null
  and to_regclass('public.pending_shelter_requests') is not null
  and to_regclass('public.care_logs') is not null
  and to_regclass('public.identification_requests') is not null
  and to_regclass('public.identification_votes') is not null
  and to_regclass('public.transport_logs') is not null
  and to_regclass('public.change_log') is not null
  and to_regclass('public.role_change_log') is not null
  and to_regclass('public.sentinel_change_requests') is not null
  and to_regclass('public.shelter_directory') is not null
  and to_regclass('public.shelter_contacts') is not null
  and to_regclass('public.messages') is not null;

-- 2) RLS enabled on all custody tables
select 'ok' as result
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles','user_roles','sentinel_applications','application_documents',
                     'ward_listings','ward_interest','shelters','sentinel_shelter_requests','authority_ward_assignment_requests',
                    'pending_shelter_requests','care_logs','identification_requests',
                    'identification_votes','transport_logs','change_log','role_change_log',
                    'sentinel_change_requests','shelter_contacts','messages')
  and not c.relrowsecurity;

-- (expect 0 rows)

-- 3) Helper functions are authenticated-only (no PUBLIC execute)
--    aclexplode on pg_proc.proacl works on every Postgres version (pg_proc_acl
--    is PG16+ only). grantee 0 = PUBLIC; NULL proacl = default ACL = PUBLIC execute.
select 'ok' as result
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('has_role','is_approved_sentinel','is_expert','is_gov','is_gov_for_region',
                     'current_region','current_clerk_user_id','append_care_log',
                     'log_change','rls_auto_enable','respond_authority_ward_assignment_request')
  and exists (
    select 1
    from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where a.grantee = 0
  );

-- (expect 0 rows)

-- 4) Storage buckets exist
select 'ok' as result
from storage.buckets
where id not in ('kyc-documents','ward-images','lab-docs','id-photos');

-- (expect 0 rows)

-- 5) Uniqueness: one shelter request per user, one active application per user,
--    and one open authority request per ward/sentinel pair
select 'ok' as result
where not exists (
  select 1 from pg_indexes
  where schemaname = 'public'
     and indexname in ('idx_pending_shelter_one_per_user','idx_apps_one_active_per_user',
                       'authority_ward_assignment_requests_one_open_pair')
);

-- (expect 0 rows)

-- 6) shelter_directory must run as SECURITY INVOKER (Supabase advisor 0010).
--    A definer view evaluates RLS as its owner, so it silently bypasses the
--    caller's policies. Fixed by 00036.
select 'ok' as result
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'shelter_directory'
  and coalesce(array_to_string(c.reloptions, ','), '') ilike '%security_invoker=true%';

-- (0 rows = the view is still SECURITY DEFINER → apply 00036)

-- 7) Private shelter columns must live in shelter_contacts, not on the
--    directory-readable shelters table (00036 moves them).
select 'ok' as result
where not exists (
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'shelters'
    and column_name in ('address', 'contact_email', 'contact_phone')
);

-- (0 rows = a private column is still exposed through shelters)

-- 8) Remediation commands, queue and deletion audit compatibility.
select 'ok' as result
where to_regprocedure('public.list_sentinels(text,integer,text,text[])') is not null
  and to_regprocedure('public.review_sentinel_change(uuid,boolean)') is not null
  and to_regprocedure('public.delete_account_data(text)') is not null
  and to_regclass('public.account_deletion_jobs') is not null
  and exists (select 1 from information_schema.columns where table_schema='public'
    and table_name='application_audit_log' and column_name='application_id' and is_nullable='YES')
  and not has_table_privilege('authenticated','public.sentinel_applications','INSERT')
  and not has_function_privilege('authenticated','public.delete_account_data(text)','EXECUTE')
  and has_function_privilege('service_role','public.delete_account_data(text)','EXECUTE');

-- 9) No direct relationship-based or government full-application read path.
select 'ok' as result where not exists (
  select 1 from pg_policies where schemaname='public' and tablename='sentinel_applications'
    and policyname in ('Apps: shelter select applicants','Apps: behoerde select region','Apps: own insert')
);


-- Post-login workflow release (00039).
select case when
  to_regprocedure('public.review_sentinel_application(uuid,public.application_status,text,text)') is not null
  and to_regprocedure('public.match_ward_interest(uuid)') is not null
  and not has_function_privilege('anon','public.match_ward_interest(uuid)','execute')
then 'ok' else 'FAIL: workflow commands missing or publicly executable' end as workflow_commands;

-- 8) Sentinel-side request dismissal column from 00033
select 'ok' as result
where exists (
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'sentinel_shelter_requests'
    and column_name = 'sentinel_hidden'
);

-- (0 rows = apply 00033_shelter_request_dismissal.sql)

-- Structured intake for document suggestions (00040).
select case when exists (
  select 1 from information_schema.columns where table_schema='public'
  and table_name='ward_listings' and column_name='intake_type' and is_nullable='NO'
) and exists (select 1 from pg_constraint where conname='ward_intake_type_valid')
then 'ok' else 'FAIL: intake migration 00040 missing' end as intake_workflow;

-- Shared case files (00042). Re-runnable migration; missing table or policy = not applied.
select case when
  to_regclass('public.case_files') is not null
  and to_regclass('public.case_file_wards') is not null
  and to_regprocedure('public.create_case_file(text,text,uuid[],text,text,date,text,text,text)') is not null
  and (select relrowsecurity from pg_class where oid = 'public.case_files'::regclass)
  and (select relrowsecurity from pg_class where oid = 'public.case_file_wards'::regclass)
  and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'case_files'
       and policyname in ('Case files: owner read','Case files: owner create','Case files: owner update')) = 3
  and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'case_file_wards'
       and policyname in ('Case membership: owner read','Case membership: owned animal add','Case membership: owner remove')) = 3
  and has_function_privilege('authenticated','public.create_case_file(text,text,uuid[],text,text,date,text,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.create_case_file(text,text,uuid[],text,text,date,text,text,text)','EXECUTE')
  and has_table_privilege('authenticated','public.case_files','SELECT')
  and has_table_privilege('authenticated','public.case_files','INSERT')
  and has_table_privilege('authenticated','public.case_files','UPDATE')
  and has_table_privilege('authenticated','public.case_file_wards','SELECT')
  and has_table_privilege('authenticated','public.case_file_wards','INSERT')
  and has_table_privilege('authenticated','public.case_file_wards','DELETE')
  and not has_table_privilege('anon','public.case_files','SELECT')
then 'ok' else 'FAIL: case-file migration 00042 missing or incomplete' end as case_files_workflow;

select case when (
  select count(*) from information_schema.columns
  where table_schema = 'public' and table_name = 'case_files'
    and column_name in ('id','owner_id','reference','title','authority_name','authority_reference',
                        'event_date','event_location','shared_origin','notes','created_at','updated_at')
) = 12 then 'ok' else 'FAIL: case_files columns incomplete' end as case_files_columns;

-- Versioned document archive (00043).
select case when
  to_regclass('public.document_archive') is not null
  and to_regprocedure('public.archive_document(text,text,text,text,uuid,uuid,uuid[],text,text,text,jsonb,uuid)') is not null
  and (select relrowsecurity from pg_class where oid = 'public.document_archive'::regclass)
  and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'document_archive'
       and policyname in ('Documents: owner select','Documents: owner insert','Documents: owner delete')) = 3
  and has_function_privilege('authenticated','public.archive_document(text,text,text,text,uuid,uuid,uuid[],text,text,text,jsonb,uuid)','EXECUTE')
  and not has_function_privilege('anon','public.archive_document(text,text,text,text,uuid,uuid,uuid[],text,text,text,jsonb,uuid)','EXECUTE')
  and has_table_privilege('authenticated','public.document_archive','SELECT')
  and has_table_privilege('authenticated','public.document_archive','INSERT')
  and not has_table_privilege('authenticated','public.document_archive','UPDATE')
  and has_table_privilege('authenticated','public.document_archive','DELETE')
  and not has_table_privilege('anon','public.document_archive','SELECT')
  and exists (select 1 from pg_constraint where conrelid = 'public.document_archive'::regclass and conname = 'document_archive_version_unique')
  and exists (select 1 from pg_constraint where conrelid = 'public.document_archive'::regclass and conname = 'document_archive_scope')
  and exists (select 1 from pg_constraint where conrelid = 'public.document_archive'::regclass and conname = 'document_archive_status')
then 'ok' else 'FAIL: document-archive migration 00043 missing or incomplete' end as document_archive_workflow;

select case when (
  select count(*) from information_schema.columns
  where table_schema = 'public' and table_name = 'document_archive'
    and column_name in ('id','root_id','owner_id','template_id','title','scope','status','version','ward_id',
                        'case_file_id','animal_ids','reference','recipient','legal_basis','data','supersedes_id',
                        'created_at','updated_at')
) = 18 then 'ok' else 'FAIL: document_archive columns incomplete' end as document_archive_columns;

select case when
  exists (select 1 from pg_trigger where tgrelid = 'public.care_logs'::regclass
    and tgname = 'care_logs_validate_insert' and tgenabled = 'O' and tgtype = 7)
  and exists (select 1 from pg_trigger where tgrelid = 'public.document_archive'::regclass
    and tgname = 'document_archive_validate_access' and tgenabled = 'O' and tgtype = 7)
  and exists (select 1 from pg_trigger where tgrelid = 'public.document_archive'::regclass
    and tgname = 'document_archive_revision_integrity' and tgenabled = 'O' and tgtype = 7)
  and not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'document_archive'
    and policyname = 'Documents: owner update')
  and not has_table_privilege('authenticated','public.document_archive','UPDATE')
then 'ok' else 'FAIL: integrity migrations 00046/00047 missing or incomplete' end as care_document_integrity;

-- Internal messages (00045).
select case when
  to_regclass('public.messages') is not null
  and (select relrowsecurity from pg_class where oid = 'public.messages'::regclass)
  and (select count(*) from pg_policies where schemaname = 'public' and tablename = 'messages'
       and policyname in ('Messages: participants read','Messages: sender insert','Messages: recipient read')) = 3
  and to_regprocedure('public.can_message(text,text)') is not null
  and to_regprocedure('public.list_message_contacts()') is not null
  and has_function_privilege('authenticated','public.can_message(text,text)','EXECUTE')
  and has_function_privilege('authenticated','public.list_message_contacts()','EXECUTE')
  and not has_function_privilege('anon','public.can_message(text,text)','EXECUTE')
  and not has_function_privilege('anon','public.list_message_contacts()','EXECUTE')
  and has_table_privilege('authenticated','public.messages','SELECT')
  and has_column_privilege('authenticated','public.messages','sender_id','INSERT')
  and has_column_privilege('authenticated','public.messages','recipient_id','INSERT')
  and has_column_privilege('authenticated','public.messages','body','INSERT')
  and has_column_privilege('authenticated','public.messages','read_at','UPDATE')
then 'ok' else 'FAIL: messages migration 00045 missing or incomplete' end as messages_workflow;

select case when (
  select count(*) from information_schema.columns
  where table_schema = 'public' and table_name = 'messages'
    and column_name in ('id','sender_id','recipient_id','body','read_at','created_at')
) = 6 then 'ok' else 'FAIL: messages columns incomplete' end as messages_columns;
