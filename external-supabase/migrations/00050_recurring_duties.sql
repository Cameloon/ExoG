-- A completed recurring duty creates its next occurrence once.
alter table public.duties
  add column if not exists recurrence_days integer,
  add column if not exists recurrence_generated boolean not null default false;
alter table public.duties drop constraint if exists duties_recurrence_days_check;
alter table public.duties add constraint duties_recurrence_days_check
  check (recurrence_days is null or recurrence_days between 1 and 365);

create or replace function public.create_next_recurring_duty()
returns trigger language plpgsql security invoker set search_path = pg_catalog, public as $$
begin
  if old.done = false and new.done = true and old.recurrence_days is not null and old.recurrence_generated = false then
    new.recurrence_generated := true;
    insert into public.duties (owner_id, case_code, reference_type, reference_id, reference_label,
      title, category, priority, due_at, recurrence_days)
    values (old.owner_id, old.case_code, old.reference_type, old.reference_id, old.reference_label,
      old.title, old.category, old.priority,
      greatest(coalesce(old.due_at, now()), now()) + make_interval(days => old.recurrence_days),
      old.recurrence_days);
  end if;
  return new;
end;
$$;
revoke all on function public.create_next_recurring_duty() from public;
drop trigger if exists duties_create_next on public.duties;
create trigger duties_create_next before update of done on public.duties
  for each row execute function public.create_next_recurring_duty();
