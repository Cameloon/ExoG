-- Optional workspace references for calendar duties.
alter table public.duties
  add column if not exists reference_type text,
  add column if not exists reference_id text,
  add column if not exists reference_label text;
alter table public.duties drop constraint if exists duties_reference_type_check;
alter table public.duties add constraint duties_reference_type_check
  check (reference_type is null or reference_type in ('animal', 'record', 'enclosure', 'contact'));
