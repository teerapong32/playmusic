-- PLAYMUSIC room retention: keep a room alive for 8 hours after the last owner heartbeat.
-- Safe to run more than once. Existing rooms receive a fresh 8-hour window once.

alter table public.music_rooms
  add column if not exists last_activity_at timestamptz not null default now(),
  add column if not exists expires_at timestamptz not null default (now() + interval '8 hours');

update public.music_rooms
   set last_activity_at = coalesce(last_activity_at, now()),
       expires_at = greatest(coalesce(expires_at, now()), now() + interval '8 hours')
 where expires_at <= now();

create index if not exists music_rooms_expires_at_idx
  on public.music_rooms(expires_at);

-- Expired rooms and their queue/device rows are hidden from all browser clients.
drop policy if exists "rooms readable" on public.music_rooms;
create policy "rooms readable" on public.music_rooms
  for select to anon, authenticated using (expires_at > now());

drop policy if exists "rooms update" on public.music_rooms;
create policy "rooms update" on public.music_rooms
  for update to anon, authenticated
  using (expires_at > now())
  with check (expires_at > now());

drop policy if exists "queue readable" on public.music_queue;
create policy "queue readable" on public.music_queue
  for select to anon, authenticated
  using (exists (
    select 1 from public.music_rooms r
     where r.id = music_queue.room_id and r.expires_at > now()
  ));

drop policy if exists "queue insert" on public.music_queue;
create policy "queue insert" on public.music_queue
  for insert to anon, authenticated
  with check (exists (
    select 1 from public.music_rooms r
     where r.id = music_queue.room_id and r.expires_at > now()
  ));

drop policy if exists "queue delete" on public.music_queue;
create policy "queue delete" on public.music_queue
  for delete to anon, authenticated
  using (exists (
    select 1 from public.music_rooms r
     where r.id = music_queue.room_id and r.expires_at > now()
  ));

-- Owner heartbeat extends expiry. It cannot revive a room that has already expired.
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
  if p_owner_secret is null or length(p_owner_secret) < 32 then
    return false;
  end if;

  select owner_secret_hash, expires_at
    into v_hash, v_expires_at
    from public.music_rooms
   where id = p_room_id
   for update;

  if not found or v_hash is null
     or v_hash <> encode(digest(convert_to(p_owner_secret, 'UTF8'), 'sha256'), 'hex') then
    return false;
  end if;

  if v_expires_at <= now() then
    delete from public.music_rooms where id = p_room_id;
    return false;
  end if;

  update public.music_rooms
     set last_activity_at = now(),
         expires_at = now() + interval '8 hours'
   where id = p_room_id;

  return true;
end;
$heartbeat$;

-- Validate device registration and heartbeat against the room's expiry as well.
create or replace function public.register_music_room_device(
  p_room_id uuid, p_device_id uuid, p_nickname text, p_token text
) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $register$
declare
  v_device public.music_room_devices%rowtype;
  v_hash text;
begin
  if p_nickname is null or char_length(btrim(p_nickname)) not between 1 and 40
     or p_token is null or length(p_token) < 32 then
    raise exception 'ข้อมูลอุปกรณ์ไม่ถูกต้อง';
  end if;
  if not exists (
    select 1 from public.music_rooms
     where id = p_room_id and expires_at > now()
  ) then
    raise exception 'ห้องเพลงนี้หมดอายุแล้ว';
  end if;
  v_hash := encode(digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
  insert into public.music_room_devices(room_id, device_id, nickname, token_hash)
  values (p_room_id, p_device_id, btrim(p_nickname), v_hash)
  on conflict (room_id, device_id) do update
    set nickname = excluded.nickname, last_seen_at = now()
    where public.music_room_devices.revoked_at is null
  returning * into v_device;
  if v_device.id is null then
    raise exception 'รีโมตเครื่องนี้ถูกเจ้าของห้องยกเลิกสิทธิ์แล้ว';
  end if;
  return jsonb_build_object('id',v_device.id,'nickname',v_device.nickname,'created_at',v_device.created_at);
end;
$register$;

create or replace function public.validate_music_room_device(p_room_id uuid, p_device_id uuid, p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $validate$
declare v_count integer;
begin
  if p_token is null or length(p_token)<32 then return false; end if;
  update public.music_room_devices d set last_seen_at=now()
   where d.room_id=p_room_id and d.device_id=p_device_id and d.revoked_at is null
     and d.token_hash=encode(digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
     and exists (
       select 1 from public.music_rooms r
        where r.id = d.room_id and r.expires_at > now()
     );
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$validate$;

create or replace function public.list_music_room_devices(p_room_id uuid, p_owner_secret text)
returns table(id uuid, device_id uuid, nickname text, created_at timestamptz, last_seen_at timestamptz)
language plpgsql security definer
set search_path = public, extensions
as $list$
declare v_hash text;
begin
  if p_owner_secret is null then raise exception 'ไม่พบรหัสเจ้าของห้อง'; end if;
  select owner_secret_hash into v_hash from public.music_rooms
   where music_rooms.id = p_room_id and expires_at > now();
  if v_hash is null or v_hash <> encode(digest(convert_to(p_owner_secret,'UTF8'),'sha256'),'hex') then
    raise exception 'ไม่มีสิทธิ์ดูรายชื่ออุปกรณ์ หรือห้องหมดอายุแล้ว';
  end if;
  return query select d.id,d.device_id,d.nickname,d.created_at,d.last_seen_at
    from public.music_room_devices d
    where d.room_id=p_room_id and d.revoked_at is null
    order by d.created_at asc;
end;
$list$;

revoke all on function public.heartbeat_music_room(uuid,text) from public;
grant execute on function public.heartbeat_music_room(uuid,text) to anon, authenticated;
revoke all on function public.register_music_room_device(uuid,uuid,text,text) from public;
grant execute on function public.register_music_room_device(uuid,uuid,text,text) to anon, authenticated;
revoke all on function public.validate_music_room_device(uuid,uuid,text) from public;
grant execute on function public.validate_music_room_device(uuid,uuid,text) to anon, authenticated;

-- Opportunistically remove expired rows (and cascade their queue/devices) when a new room is created.
create or replace function public.purge_expired_music_rooms_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $purge$
begin
  delete from public.music_rooms where expires_at <= now();
  return new;
end;
$purge$;

drop trigger if exists purge_expired_music_rooms_before_insert on public.music_rooms;
create trigger purge_expired_music_rooms_before_insert
before insert on public.music_rooms
for each statement execute function public.purge_expired_music_rooms_before_insert();

notify pgrst, 'reload schema';
