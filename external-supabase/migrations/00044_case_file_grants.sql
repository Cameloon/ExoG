-- Repair migration: 00042 originally created the case-file tables without
-- explicit table grants. RLS policies do not grant table access. Without these
-- grants the invoker RPC fails with "permission denied for table case_files".
grant select, insert, update on public.case_files to authenticated;
grant select, insert, delete on public.case_file_wards to authenticated;
revoke all on public.case_files, public.case_file_wards from anon;
