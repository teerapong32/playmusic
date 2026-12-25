-- Add room genre metadata to existing PLAYMUSIC installations.
alter table public.music_rooms
  add column if not exists genre text not null default 'เพลงทั่วไป';
