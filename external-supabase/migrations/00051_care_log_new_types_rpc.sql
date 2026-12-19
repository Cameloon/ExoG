-- Accept structured health entries through the existing guarded append RPC.
create or replace function public.append_care_log(
  p_ward_id uuid,
  p_author_name text,
  p_type text,
  p_note text,
  p_rationale text,
  p_metrics jsonb default '{}'::jsonb
)
returns table (
  ward_id uuid,
  author_name text,
  type text,
  note text,
  rationale text,
  metrics jsonb,
  hash text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := public.current_clerk_user_id();
  v_prev_hash text;
  v_created_at timestamptz := now();
  v_hash text;
begin
  if v_user is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if p_type not in ('Fütterung', 'Medizin', 'Beobachtung', 'Klima', 'Reinigung', 'Häutung', 'Gewicht') then
    raise exception 'invalid care-log type' using errcode = '22023';
  end if;

  if not (
    public.has_role(v_user, 'admin')
    or exists (
      select 1 from public.ward_listings w
      where w.id = p_ward_id and w.owner_id = v_user
    )
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_ward_id::text));

  select c.hash
    into v_prev_hash
  from public.care_logs c
  where c.ward_id = p_ward_id
  order by c.created_at desc, c.id desc
  limit 1;

  v_hash := 'H-' || upper(substr(encode(digest(
    concat_ws('|', p_ward_id::text, p_type, p_note, p_rationale, p_author_name, v_created_at::text, coalesce(v_prev_hash, '')),
    'sha256'
  ), 'hex'), 1, 32));

  return query
    insert into public.care_logs (
      ward_id, author_id, author_name, type, note, rationale, metrics, prev_hash, hash, created_at
    )
    values (
      p_ward_id, v_user, p_author_name, p_type, p_note, coalesce(p_rationale, ''),
      coalesce(p_metrics, '{}'::jsonb), v_prev_hash, v_hash, v_created_at
    )
    returning
      care_logs.ward_id,
      care_logs.author_name,
      care_logs.type,
      care_logs.note,
      care_logs.rationale,
      care_logs.metrics,
      care_logs.hash,
      care_logs.created_at;
end;
$$;
revoke execute on function public.append_care_log(uuid, text, text, text, text, jsonb) from public;
