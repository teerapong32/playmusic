-- Store the nickname of the person who requested each queued/current song.
alter table public.music_queue
  add column if not exists requested_by text not null default '';

alter table public.music_rooms
  add column if not exists current_requested_by text;
