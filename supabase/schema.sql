-- MOGGED database setup. Paste ALL of this into Supabase → SQL Editor → New query → Run.
-- Safe to run again: it drops and recreates its own policies and functions.

-- 1) One table holds every document (profiles, posts, battles, messages, private data...)
create table if not exists public.docs (
  path        text primary key,
  col         text not null,
  owner       uuid not null default auth.uid(),
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
create index if not exists docs_col_idx on public.docs (col, updated_at desc);
create index if not exists docs_to_idx  on public.docs ((data->>'to'));

create table if not exists public.app_config (key text primary key, value text);
create table if not exists public.leases (path text primary key, holder text not null, expires timestamptz not null);
create table if not exists public.ai_usage (uid uuid not null, day date not null, n int not null default 0, primary key (uid, day));

-- 2) Helpers
create or replace function public.is_app_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_config where key = 'owner' and value = auth.uid()::text)
$$;
create or replace function public.app_owner() returns text language sql stable security definer set search_path = public as $$
  select value from app_config where key = 'owner'
$$;
create or replace function public.seg(p text, i int) returns text language sql immutable as $$ select split_part(p, '/', i) $$;

-- who may READ a document
create or replace function public.can_read(p text, d jsonb) returns boolean language sql stable as $$
  select case
    when auth.uid() is null then false
    when p like 'data/users/%'    then seg(p,3) = auth.uid()::text
    when p like 'reports/%'       then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'dms/%'           then d->>'from' = auth.uid()::text or d->>'to' = auth.uid()::text
    when p like 'notifications/%' then d->>'to' = auth.uid()::text or d->>'from' = auth.uid()::text
    else true
  end
$$;

-- who may WRITE (create / change / delete) a document
create or replace function public.can_write(p text, row_owner uuid, d jsonb) returns boolean language sql stable as $$
  select case
    when auth.uid() is null then false
    -- bans: only the owner sets them, and a banned account can't create or change anything
    when p like 'bans/%' then is_app_owner()
    when exists (select 1 from public.docs b where b.path = 'bans/' || auth.uid()::text) then false
    when p like 'data/users/%' then seg(p,3) = auth.uid()::text
    when p like 'profiles/%'   then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'views/%'      then seg(p,2) = auth.uid()::text
    when p like 'reports/%'    then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'verified/%'   then is_app_owner()
    when p like 'dms/%'        then d->>'from' = auth.uid()::text
    -- shared game objects both players need to update
    when p like 'battles/%' or p like 'trades/%' or p like 'limited/%' then true
    when p like 'usernames/%'  then coalesce(d->>'uid', auth.uid()::text) = auth.uid()::text or is_app_owner()
    when p like 'notifications/%' then d->>'from' = auth.uid()::text or d->>'to' = auth.uid()::text
    -- everything else: you can change what you created; the site owner can moderate
    else row_owner = auth.uid() or is_app_owner()
  end
$$;

-- 3) Row-level security
alter table public.docs enable row level security;
drop policy if exists docs_select on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;
create policy docs_select on public.docs for select to authenticated using (can_read(path, data));
create policy docs_insert on public.docs for insert to authenticated with check (owner = auth.uid() and can_write(path, owner, data));
create policy docs_update on public.docs for update to authenticated using (can_write(path, owner, data)) with check (can_write(path, owner, data));
create policy docs_delete on public.docs for delete to authenticated using (can_write(path, owner, data) or (path like 'notifications/%' and data->>'to' = auth.uid()::text));

grant select, insert, update, delete on public.docs to authenticated;
alter table public.app_config enable row level security;
alter table public.leases enable row level security;
alter table public.ai_usage enable row level security;

-- 4) Short locks (so two people can't grab the same battle/serial at once)
create or replace function public.acquire_lease(p_path text, p_holder text, p_ttl_ms int) returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  if auth.uid() is null then return false; end if;
  insert into leases(path, holder, expires) values (p_path, p_holder, now() + make_interval(secs => least(greatest(p_ttl_ms,1000),600000)/1000.0))
  on conflict (path) do update set holder = excluded.holder, expires = excluded.expires
    where leases.expires < now() or leases.holder = excluded.holder
  returning true into ok;
  return coalesce(ok, false);
end $$;

-- 5) AI daily limit per person (protects your free AI quota)
create or replace function public.bump_ai() returns int language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if auth.uid() is null then return 9999; end if;
  insert into ai_usage(uid, day, n) values (auth.uid(), current_date, 1)
  on conflict (uid, day) do update set n = ai_usage.n + 1 returning n into c;
  return c;
end $$;

grant execute on function public.acquire_lease(text,text,int), public.bump_ai(), public.app_owner(), public.is_app_owner() to authenticated;

-- 6) Live updates
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;
alter table public.docs replica identity full;

-- 7) Photo & video storage (public links with random, unguessable names; only you can upload/delete your own files)
insert into storage.buckets (id, name, public, file_size_limit) values ('media', 'media', true, 33554432)
on conflict (id) do update set public = true, file_size_limit = 33554432;
drop policy if exists media_insert on storage.objects;
drop policy if exists media_delete on storage.objects;
create policy media_insert on storage.objects for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_app_owner()));

-- 8) AFTER you create your own account on the site, make yourself the owner (DEVELOPER title, moderation):
--    Supabase → Authentication → Users → copy your User UID, then run:
--    insert into public.app_config(key, value) values ('owner', 'PASTE-YOUR-USER-UID-HERE')
--      on conflict (key) do update set value = excluded.value;

-- MOGGED phone notifications: private tables only the notification function can use
create table if not exists public.push_keys (id int primary key, public_key text not null, private_key text not null);
create table if not exists public.push_sent (id text primary key, at timestamptz not null default now());
alter table public.push_keys enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_keys, public.push_sent from anon, authenticated;

-- feedback: only the sender and the site owner can read it
create or replace function public.can_read(p text, d jsonb) returns boolean language sql stable as $$
  select case
    when auth.uid() is null then false
    when p like 'data/users/%'    then seg(p,3) = auth.uid()::text
    when p like 'reports/%'       then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'feedback/%'      then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'dms/%'           then d->>'from' = auth.uid()::text or d->>'to' = auth.uid()::text
    when p like 'notifications/%' then d->>'to' = auth.uid()::text or d->>'from' = auth.uid()::text
    else true
  end
$$;

-- owner-only stats: totals and counts, never anyone's private content
create or replace function public.app_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  now_ms numeric := extract(epoch from now()) * 1000;
  r jsonb;
begin
  if not is_app_owner() then raise exception 'Only the MOGGED owner can see stats'; end if;
  with p as (select split_part(path,'/',2) as uid, data from docs where col = 'profiles'),
  priv as (select split_part(col,'/',3) as uid, data->>'kind' as kind, path from docs where col like 'data/users/%')
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'accounts', (select count(*) from auth.users),
      'setup', (select count(*) from p where data ? 'username'),
      'scans', (select count(*) from priv where kind = 'analysis'),
      'checkins', (select count(*) from priv where kind = 'checkin'),
      'blueprints', (select count(*) from priv where path like '%/blueprint'),
      'battles', (select count(*) from docs where col = 'battles' and data->>'status' = 'done'),
      'shorts', (select count(*) from docs where col = 'videos'),
      'posts', (select count(*) from docs where col in ('posts','wall')),
      'stories', (select count(*) from docs where col = 'stories'),
      'comments', (select count(*) from docs where col = 'comments'),
      'likes', (select count(*) from docs where col = 'likes'),
      'follows', (select count(*) from docs where col = 'follows'),
      'messages', (select count(*) from docs where col = 'dms'),
      'crews', (select count(*) from docs where col = 'crews'),
      'tentries', (select count(*) from docs where col = 'tentries'),
      'votes', (select count(*) from docs where col = 'votes'),
      'push', (select count(*) from docs where path like 'data/users/%/push' and jsonb_array_length(coalesce(data->'subs','[]'::jsonb)) > 0),
      'invited', (select count(*) from p where coalesce(data->>'invitedBy','') not in ('','null'))),
    'active', jsonb_build_object(
      'hour', (select count(*) from p where coalesce((data->>'lastSeen')::numeric,0) > now_ms - 3600000),
      'day',  (select count(*) from p where coalesce((data->>'lastSeen')::numeric,0) > now_ms - 86400000),
      'week', (select count(*) from p where coalesce((data->>'lastSeen')::numeric,0) > now_ms - 604800000)),
    'funnel', jsonb_build_object(
      'accounts', (select count(*) from auth.users),
      'setup', (select count(*) from p where data ? 'username'),
      'scanned', (select count(distinct uid) from priv where kind = 'analysis'),
      'battled', (select count(distinct u) from (select data->>'p1' u from docs where col='battles' and data->>'status'='done' union select data->>'p2' from docs where col='battles' and data->>'status'='done') b),
      'posted', (select count(distinct data->>'uid') from docs where col in ('videos','posts','wall','stories')),
      'invited', (select count(distinct data->>'invitedBy') from p where coalesce(data->>'invitedBy','') not in ('','null'))),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('d', to_char(d,'YYYY-MM-DD'), 'n', n) order by d), '[]'::jsonb) from (
       select g::date d, (select count(*) from auth.users u where (u.created_at at time zone 'America/New_York')::date = g::date) n
       from generate_series((now() at time zone 'America/New_York')::date - 13, (now() at time zone 'America/New_York')::date, interval '1 day') g) s),
    'top', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select uid, data->>'username' username, coalesce((data->>'xp')::numeric,0) xp, (data->>'lastSeen')::numeric "lastSeen"
       from p where data ? 'username' order by coalesce((data->>'lastSeen')::numeric,0) desc limit 10) t),
    'storage_mb', (select round(coalesce(sum((metadata->>'size')::numeric),0)/1048576, 1) from storage.objects),
    'db_mb', round(pg_database_size(current_database())/1048576.0, 1)
  ) into r;
  return r;
end $$;
revoke all on function public.app_stats() from public, anon;
grant execute on function public.app_stats() to authenticated;

-- ============ crew group chat (Dec 2026) ============
-- crew group chats: only crew members can read or post
create or replace function public.is_crew_member(c text) returns boolean language sql stable security definer set search_path = public as $$
  select c is not null and c <> ''
    and exists (select 1 from public.docs where path = 'profiles/' || auth.uid()::text and data->>'crew' = c)
    and not exists (select 1 from public.docs where path = 'crews/' || c and coalesce(data->'kicked', '[]'::jsonb) ? auth.uid()::text)
$$;
grant execute on function public.is_crew_member(text) to authenticated;

create or replace function public.can_read(p text, d jsonb) returns boolean language sql stable as $$
  select case
    when auth.uid() is null then false
    when p like 'data/users/%'    then seg(p,3) = auth.uid()::text
    when p like 'reports/%'       then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'feedback/%'      then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'dms/%'           then d->>'from' = auth.uid()::text or d->>'to' = auth.uid()::text
    when p like 'notifications/%' then d->>'to' = auth.uid()::text or d->>'from' = auth.uid()::text
    when p like 'crewchat/%'      then is_crew_member(d->>'crew') or is_app_owner()
    else true
  end
$$;

create or replace function public.can_write(p text, row_owner uuid, d jsonb) returns boolean language sql stable as $$
  select case
    when auth.uid() is null then false
    when p like 'bans/%' then is_app_owner()
    when exists (select 1 from public.docs b where b.path = 'bans/' || auth.uid()::text) then false
    when p like 'data/users/%' then seg(p,3) = auth.uid()::text
    when p like 'profiles/%'   then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'views/%'      then seg(p,2) = auth.uid()::text
    when p like 'reports/%'    then seg(p,2) = auth.uid()::text or is_app_owner()
    when p like 'verified/%'   then is_app_owner()
    when p like 'dms/%'        then d->>'from' = auth.uid()::text
    when p like 'crewchat/%'   then (row_owner = auth.uid() and is_crew_member(d->>'crew')) or is_app_owner()
    when p like 'battles/%' or p like 'trades/%' or p like 'limited/%' then true
    when p like 'usernames/%'  then coalesce(d->>'uid', auth.uid()::text) = auth.uid()::text or is_app_owner()
    when p like 'notifications/%' then d->>'from' = auth.uid()::text or d->>'to' = auth.uid()::text
    else row_owner = auth.uid() or is_app_owner()
  end
$$;
