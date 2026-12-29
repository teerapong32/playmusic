-- PLAYMUSIC Supabase database bootstrap / repair
-- Safe to run more than once in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.music_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My Music Room',
  genre text not null default 'เพลงทั่วไป',
  play_mode text not null default 'normal' check (play_mode in ('normal', 'karaoke')),
  owner_secret_hash text,
  current_video_id text,
  current_title text,
  current_channel text,
  current_thumbnail text,
  current_requested_by text,
  is_playing boolean not null default false,
  position_seconds integer not null default 0,
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '8 hours'),
  created_at timestamptz not null default now()
);

create table if not exists public.music_queue (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.music_rooms(id) on delete cascade,
  video_id text not null,
  title text not null,
  channel text not null default '',
  thumbnail text not null default '',
  requested_by text not null default '',
  added_at timestamptz not null default now()
);

-- Bring older installations up to the current application schema.
alter table public.music_rooms add column if not exists genre text not null default 'เพลงทั่วไป';
alter table public.music_rooms add column if not exists play_mode text not null default 'normal';
alter table public.music_rooms add column if not exists owner_secret_hash text;
alter table public.music_rooms add column if not exists current_requested_by text;
alter table public.music_rooms add column if not exists position_seconds integer not null default 0;
alter table public.music_rooms add column if not exists updated_at timestamptz not null default now();
alter table public.music_rooms add column if not exists last_activity_at timestamptz not null default now();
alter table public.music_rooms add column if not exists expires_at timestamptz not null default (now() + interval '8 hours');
alter table public.music_queue add column if not exists requested_by text not null default '';


-- Remote device registry.
-- Raw device tokens are never stored; only SHA-256 hashes are kept.
create table if not exists public.music_room_devices (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.music_rooms(id) on delete cascade,
  device_id uuid not null,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  token_hash text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (room_id, device_id),
  unique (room_id, token_hash)
);

create index if not exists music_room_devices_room_active_idx
  on public.music_room_devices(room_id, created_at)
  where revoked_at is null;

alter table public.music_room_devices enable row level security;

-- Do not expose the device registry through direct anon/authenticated REST access.
-- Follow-up SECURITY DEFINER RPCs will mediate registration, listing and revocation.
revoke all on public.music_room_devices from anon, authenticated;
drop policy if exists "room devices inaccessible directly" on public.music_room_devices;
create policy "room devices inaccessible directly"
  on public.music_room_devices
  for all to anon, authenticated
  using (false)
  with check (false);

create index if not exists music_queue_room_added_idx
  on public.music_queue(room_id, added_at);

alter table public.music_rooms enable row level security;
alter table public.music_queue enable row level security;

-- MVP access: anyone holding a room link can read/update that room and its queue.
-- Tighten these policies and add authenticated room membership before public production use.
drop policy if exists "rooms readable" on public.music_rooms;
create policy "rooms readable" on public.music_rooms for select to anon, authenticated using (expires_at > now());
drop policy if exists "rooms create" on public.music_rooms;
create policy "rooms create" on public.music_rooms for insert to anon, authenticated with check (true);
drop policy if exists "rooms update" on public.music_rooms;
create policy "rooms update" on public.music_rooms for update to anon, authenticated using (expires_at > now()) with check (expires_at > now());
drop policy if exists "rooms delete" on public.music_rooms;
drop policy if exists "legacy rooms delete" on public.music_rooms;
-- Existing rooms created before owner keys were introduced can still be closed
-- by the old page-exit cleanup. New rooms require the owner-only RPC below.
create policy "legacy rooms delete" on public.music_rooms for delete to anon, authenticated using (owner_secret_hash is null);

drop policy if exists "queue readable" on public.music_queue;
create policy "queue readable" on public.music_queue for select to anon, authenticated using (exists (select 1 from public.music_rooms r where r.id = music_queue.room_id and r.expires_at > now()));
drop policy if exists "queue insert" on public.music_queue;
create policy "queue insert" on public.music_queue for insert to anon, authenticated with check (exists (select 1 from public.music_rooms r where r.id = music_queue.room_id and r.expires_at > now()));
drop policy if exists "queue delete" on public.music_queue;
create policy "queue delete" on public.music_queue for delete to anon, authenticated using (exists (select 1 from public.music_rooms r where r.id = music_queue.room_id and r.expires_at > now()));

-- Owner-only room closure. The raw owner key is never stored in the database.
create or replace function public.close_music_room(p_room_id uuid, p_owner_secret text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $close$
declare
  saved_hash text;
begin
  if p_owner_secret is null or length(p_owner_secret) < 32 then
    return false;
  end if;

  select owner_secret_hash into saved_hash
  from public.music_rooms
  where id = p_room_id
  for update;

  if saved_hash is null or saved_hash <> encode(digest(convert_to(p_owner_secret, 'UTF8'), 'sha256'), 'hex') then
    return false;
  end if;

  delete from public.music_rooms where id = p_room_id;
  return found;
end;
$close$;

revoke all on function public.close_music_room(uuid, text) from public;
grant execute on function public.close_music_room(uuid, text) to anon, authenticated;
 
-- Owner heartbeat: extend a live room by another eight hours.
create or replace function public.heartbeat_music_room(p_room_id uuid, p_owner_secret text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $heartbeat$
declare
  v_hash text;
  v_expires_at timestamptz;
begin
  if p_owner_secret is null or length(p_owner_secret) < 32 then return false; end if;
  select owner_secret_hash, expires_at into v_hash, v_expires_at
    from public.music_rooms where id = p_room_id for update;
  if not found or v_hash is null
     or v_hash <> encode(digest(convert_to(p_owner_secret, 'UTF8'), 'sha256'), 'hex') then
    return false;
  end if;
  if v_expires_at <= now() then
    delete from public.music_rooms where id = p_room_id;
    return false;
  end if;
  update public.music_rooms
     set last_activity_at = now(), expires_at = now() + interval '8 hours'
   where id = p_room_id;
  return true;
end;
$heartbeat$;

revoke all on function public.heartbeat_music_room(uuid, text) from public;
grant execute on function public.heartbeat_music_room(uuid, text) to anon, authenticated;


grant usage on schema public to anon, authenticated;
grant select, insert, delete on public.music_rooms to anon, authenticated;
-- Do not let a room guest replace or clear the owner's secret hash.
revoke update on table public.music_rooms from anon, authenticated;
grant update (
  name, genre, play_mode, current_video_id, current_title, current_channel,
  current_thumbnail, current_requested_by, is_playing, position_seconds, updated_at
) on public.music_rooms to anon, authenticated;
grant select, insert, delete on public.music_queue to anon, authenticated;

-- Remove expired rooms opportunistically whenever a new room is created.
create or replace function public.purge_expired_music_rooms_before_insert()
returns trigger language plpgsql security definer set search_path = public as $purge$
begin
  delete from public.music_rooms where expires_at <= now();
  return new;
end;
$purge$;
drop trigger if exists purge_expired_music_rooms_before_insert on public.music_rooms;
create trigger purge_expired_music_rooms_before_insert before insert on public.music_rooms
for each statement execute function public.purge_expired_music_rooms_before_insert();

-- Enable Supabase Realtime without failing if the tables are already published.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'music_rooms'
  ) then
    alter publication supabase_realtime add table public.music_rooms;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'music_queue'
  ) then
    alter publication supabase_realtime add table public.music_queue;
  end if;
end $$;

-- Tell PostgREST/Supabase API to refresh its schema cache.
notify pgrst, 'reload schema';
