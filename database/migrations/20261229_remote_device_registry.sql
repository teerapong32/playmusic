-- PLAYMUSIC: remote device registry migration
-- Safe to run more than once. This creates the registry only;
-- application RPCs for registration/listing/revocation are a separate code change.
create extension if not exists pgcrypto;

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
revoke all on public.music_room_devices from anon, authenticated;

drop policy if exists "room devices inaccessible directly" on public.music_room_devices;
create policy "room devices inaccessible directly"
  on public.music_room_devices
  for all to anon, authenticated
  using (false)
  with check (false);

notify pgrst, 'reload schema';
