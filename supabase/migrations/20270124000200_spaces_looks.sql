-- Spaces 2.0 looks (additive only): a chosen scene ("vibe") for a space's drawn header, and a cover photo + scene
-- for folders. Null scene = the automatic choice from what the space holds. Nothing existing is rewritten.
alter table public.lists add column if not exists scene text
  check (scene is null or scene ~ '^[a-z][a-z0-9-]{0,23}$');
alter table public.space_folders add column if not exists scene text
  check (scene is null or scene ~ '^[a-z][a-z0-9-]{0,23}$');
alter table public.space_folders add column if not exists cover jsonb
  check (cover is null or (jsonb_typeof(cover) = 'object' and octet_length(cover::text) <= 3000));
