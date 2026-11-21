-- Internal, participant-only messaging between approved sentinels,
-- authorities and admins. No external transmission, no contact data beyond
-- what the participants already exchange in the shelter network.
begin;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id text not null,
  recipient_id text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_body_length check (length(btrim(body)) between 1 and 5000),
  constraint messages_distinct_parties check (sender_id <> recipient_id)
);

create index if not exists messages_recipient_created on public.messages(recipient_id, created_at desc);
create index if not exists messages_sender_created on public.messages(sender_id, created_at desc);
create index if not exists messages_recipient_unread on public.messages(recipient_id) where read_at is null;

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, insert (sender_id, recipient_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

-- Sentinels may write each other and reply to an authority/admin who wrote
-- first. Authorities/admins may start a conversation with any approved
-- sentinel. Everything else is rejected by the insert policy.
create or replace function public.can_message(_sender text, _recipient text)
returns boolean language sql stable security definer set search_path = public as $$
  select _sender is not null and _recipient is not null
    and _sender <> _recipient
    and _sender = public.current_clerk_user_id()
    and (
      (public.is_approved_sentinel(_sender) and public.is_approved_sentinel(_recipient))
      or (
        (public.has_role(_sender, 'admin') or (auth.jwt() ->> 'app_role') in ('behoerde', 'gov'))
        and public.is_approved_sentinel(_recipient)
      )
      or (
        public.is_approved_sentinel(_sender)
        and exists (
          select 1 from public.messages m
          where m.sender_id = _recipient and m.recipient_id = _sender
        )
      )
    )
$$;
revoke all on function public.can_message(text, text) from public, anon;
grant execute on function public.can_message(text, text) to authenticated;

-- Minimal address book: authorities/admins see approved sentinels; sentinels
-- see other approved sentinels plus authorities/admins who already wrote them.
create or replace function public.list_message_contacts()
returns table (user_id text, display_name text, role text, region text)
language plpgsql stable security definer set search_path = public as $$
declare me text := public.current_clerk_user_id();
begin
  if me is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if public.has_role(me, 'admin') or (auth.jwt() ->> 'app_role') in ('behoerde', 'gov') then
    return query
      select a.user_id,
             coalesce(nullif(p.display_name, ''), a.full_name),
             'sentinel'::text,
             coalesce(p.region, a.region)
      from public.sentinel_applications a
      left join public.profiles p on p.id = a.user_id
      where a.status = 'approved'
      order by 2;
  elsif public.is_approved_sentinel(me) then
    return query
      select contacts.user_id, contacts.display_name, contacts.role, contacts.region
      from (
        select a.user_id,
               coalesce(nullif(p.display_name, ''), a.full_name) as display_name,
               'sentinel'::text as role,
               coalesce(p.region, a.region) as region
        from public.sentinel_applications a
        left join public.profiles p on p.id = a.user_id
        where a.status = 'approved' and a.user_id <> me
        union
        select m.sender_id,
               coalesce(nullif(p.display_name, ''), m.sender_id),
               case when public.has_role(m.sender_id, 'admin') then 'admin' else 'behoerde' end,
               p.region
        from (
          select distinct sender_id from public.messages where recipient_id = me
        ) m
        left join public.profiles p on p.id = m.sender_id
        where not public.is_approved_sentinel(m.sender_id)
      ) contacts
      order by contacts.display_name;
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;
revoke all on function public.list_message_contacts() from public, anon;
grant execute on function public.list_message_contacts() to authenticated;

drop policy if exists "Messages: participants read" on public.messages;
create policy "Messages: participants read" on public.messages for select to authenticated
  using (sender_id = public.current_clerk_user_id() or recipient_id = public.current_clerk_user_id());

drop policy if exists "Messages: sender insert" on public.messages;
create policy "Messages: sender insert" on public.messages for insert to authenticated
  with check (sender_id = public.current_clerk_user_id() and public.can_message(sender_id, recipient_id));

drop policy if exists "Messages: recipient read" on public.messages;
create policy "Messages: recipient read" on public.messages for update to authenticated
  using (recipient_id = public.current_clerk_user_id())
  with check (recipient_id = public.current_clerk_user_id());

commit;
