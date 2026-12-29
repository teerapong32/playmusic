-- PLAYMUSIC remote device registration and owner management RPCs.
-- Apply after 20261229_remote_device_registry.sql.
create or replace function public.register_music_room_device(
  p_room_id uuid, p_device_id uuid, p_nickname text, p_token text
) returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $fn$
declare
  v_device public.music_room_devices%rowtype;
  v_hash text;
begin
  if p_nickname is null or char_length(btrim(p_nickname)) not between 1 and 40
     or p_token is null or length(p_token) < 32 then
    raise exception 'ข้อมูลอุปกรณ์ไม่ถูกต้อง';
  end if;
  if not exists (select 1 from public.music_rooms where id = p_room_id) then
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
$fn$;

create or replace function public.list_music_room_devices(p_room_id uuid, p_owner_secret text)
returns table(id uuid, device_id uuid, nickname text, created_at timestamptz, last_seen_at timestamptz)
language plpgsql security definer
set search_path = public, extensions
as $fn$
declare v_hash text;
begin
  if p_owner_secret is null then raise exception 'ไม่พบรหัสเจ้าของห้อง'; end if;
  select owner_secret_hash into v_hash from public.music_rooms where music_rooms.id = p_room_id;
  if v_hash is null or v_hash <> encode(digest(convert_to(p_owner_secret,'UTF8'),'sha256'),'hex') then
    raise exception 'ไม่มีสิทธิ์ดูรายชื่ออุปกรณ์';
  end if;
  return query select d.id,d.device_id,d.nickname,d.created_at,d.last_seen_at
    from public.music_room_devices d
    where d.room_id=p_room_id and d.revoked_at is null
    order by d.created_at asc;
end;
$fn$;

create or replace function public.revoke_music_room_device(p_room_id uuid, p_device_row_id uuid, p_owner_secret text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $fn$
declare v_hash text;
begin
  if p_owner_secret is null then return false; end if;
  select owner_secret_hash into v_hash from public.music_rooms where id=p_room_id;
  if v_hash is null or v_hash <> encode(digest(convert_to(p_owner_secret,'UTF8'),'sha256'),'hex') then
    return false;
  end if;
  update public.music_room_devices set revoked_at=now()
   where id=p_device_row_id and room_id=p_room_id and revoked_at is null;
  return found;
end;
$fn$;

create or replace function public.validate_music_room_device(p_room_id uuid, p_device_id uuid, p_token text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $fn$
declare v_count integer;
begin
  if p_token is null or length(p_token)<32 then return false; end if;
  update public.music_room_devices d set last_seen_at=now()
   where d.room_id=p_room_id and d.device_id=p_device_id and d.revoked_at is null
     and d.token_hash=encode(digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$fn$;

revoke all on function public.register_music_room_device(uuid,uuid,text,text) from public;
revoke all on function public.list_music_room_devices(uuid,text) from public;
revoke all on function public.revoke_music_room_device(uuid,uuid,text) from public;
revoke all on function public.validate_music_room_device(uuid,uuid,text) from public;
grant execute on function public.register_music_room_device(uuid,uuid,text,text) to anon, authenticated;
grant execute on function public.list_music_room_devices(uuid,text) to anon, authenticated;
grant execute on function public.revoke_music_room_device(uuid,uuid,text) to anon, authenticated;
grant execute on function public.validate_music_room_device(uuid,uuid,text) to anon, authenticated;
notify pgrst, 'reload schema';
