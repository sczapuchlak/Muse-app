-- Spaces 2.0 (M2): mirrors and widgets. Additive only: no existing row changes.
--
-- A mirror is a block that shows another card. It holds no card data of its own: `source_block_id` points at the one
-- original, so an edit anywhere changes the original and every mirror shows it. Removing a mirror never touches the
-- original; deleting the original removes its mirrors (the app says so before it happens).
--
-- A widget is a block that reads the cards around it (by their field roles: date, cost, status…) and stores only its
-- own settings (type, scope, board columns and order), never copies of card values.

alter table public.list_blocks add column source_block_id uuid;
alter table public.list_blocks add constraint list_blocks_source_fk
  foreign key (user_id, source_block_id) references public.list_blocks (user_id, id) on delete cascade;
create index list_blocks_source on public.list_blocks (source_block_id) where source_block_id is not null;

alter table public.list_blocks drop constraint list_blocks_kind_check;
alter table public.list_blocks add constraint list_blocks_kind_check
  check (kind in ('checklist', 'note', 'images', 'link', 'heading', 'card', 'mirror', 'widget'));
-- Only mirrors point at a source, and every mirror does (and never at itself).
alter table public.list_blocks add constraint list_blocks_mirror_source
  check ((kind = 'mirror') = (source_block_id is not null) and source_block_id is distinct from id);

-- A mirror's source must be a card (not another mirror), owned by the same person (the foreign key already ensures that).
create function muse_private.check_list_block_source() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.source_block_id is not null and not exists (
    select 1 from public.list_blocks s where s.user_id = new.user_id and s.id = new.source_block_id and s.kind = 'card'
  ) then raise exception 'A mirror shows a card' using errcode = '23514'; end if;
  -- A card that is mirrored stays a card.
  if tg_op = 'UPDATE' and old.kind = 'card' and new.kind <> 'card' and exists (select 1 from public.list_blocks m where m.source_block_id = old.id)
  then raise exception 'This card is mirrored elsewhere' using errcode = '23514'; end if;
  return new;
end $$;
revoke all on function muse_private.check_list_block_source() from public, anon;
create trigger list_blocks_source_check before insert or update of source_block_id, kind on public.list_blocks
  for each row execute function muse_private.check_list_block_source();

create or replace function muse_private.valid_list_block(k text, d jsonb) returns boolean language sql immutable set search_path = '' as $$
 select jsonb_typeof(d) = 'object' and pg_column_size(d) <= 262144 and case k
  when 'link' then coalesce(d->>'url', '') = '' or ((d->>'url') ~* '^https?://[^\s]+$' and char_length(d->>'url') <= 2048)
  when 'note' then d->'doc' is null or (jsonb_typeof(d->'doc') = 'object' and d->'doc'->>'type' = 'doc')
  when 'images' then d->'images' is null or (jsonb_typeof(d->'images') = 'array' and jsonb_array_length(d->'images') <= 40)
  when 'card' then d->'fields' is null or (jsonb_typeof(d->'fields') = 'array' and jsonb_array_length(d->'fields') <= 24)
  when 'heading' then char_length(coalesce(d->>'text', '')) <= 500
  when 'mirror' then pg_column_size(d) <= 2048
  when 'widget' then coalesce(d->>'type', '') ~ '^[a-z]{2,20}$' and pg_column_size(d) <= 32768
  else true end
$$;
