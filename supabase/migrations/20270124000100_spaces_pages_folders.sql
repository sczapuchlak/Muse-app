-- Spaces 2.0 phase 1: folders, and pages with subpages. Additive only: every existing space, section, block and item
-- keeps its id and its content, and nothing is rewritten.
--
-- Folder → Space → Page → Subpage → Section → Block.
-- - A folder groups spaces in the library. Spaces without a folder stay loose, exactly as today.
-- - A space (a `lists` row) always has its main page: the content whose `page_id` is null, which is everything that
--   exists today. More pages are `space_pages` rows; a page may sit under another page (a subpage), up to five levels.
-- - Sections, blocks and items carry the page they live on (`page_id`; null = the space's main page). A section's
--   blocks and items always live on the section's page.
-- - Deleting a page deletes its subpages and everything on them (the app asks first and releases photos itself).

create table public.space_folders (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 80),
 icon text check (icon is null or char_length(icon) between 1 and 40),
 paint jsonb check (paint is null or (jsonb_typeof(paint) = 'object' and pg_column_size(paint) <= 1024)),
 position integer not null default 0 check (position >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (user_id, id)
);
create index space_folders_owner on public.space_folders (user_id, position);

alter table public.lists add column folder_id uuid;
alter table public.lists add constraint lists_folder_fk foreign key (user_id, folder_id) references public.space_folders (user_id, id) on delete set null (folder_id);
create index lists_folder on public.lists (folder_id) where folder_id is not null;
-- The main page's name in the page tree (null = "Overview").
alter table public.lists add column home_title text check (home_title is null or char_length(btrim(home_title)) between 1 and 80);

create table public.space_pages (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 list_id uuid not null,
 parent_id uuid,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 icon text check (icon is null or char_length(icon) between 1 and 40),
 description text check (description is null or char_length(description) <= 500),
 cover jsonb check (cover is null or (jsonb_typeof(cover) = 'object' and pg_column_size(cover) <= 4096)),
 paint jsonb check (paint is null or (jsonb_typeof(paint) = 'object' and pg_column_size(paint) <= 1024)),
 position integer not null default 0 check (position >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (parent_id is null or parent_id <> id),
 unique (user_id, id),
 unique (user_id, list_id, id),
 foreign key (user_id, list_id) references public.lists (user_id, id) on delete cascade,
 -- A subpage lives in the same space as its parent (the guard below checks that too, with a clearer message).
 foreign key (user_id, list_id, parent_id) references public.space_pages (user_id, list_id, id) on delete cascade deferrable initially immediate
);
create index space_pages_list on public.space_pages (list_id, parent_id, position);

-- Pages nest at most five levels below the main page, never inside themselves, and never across spaces.
create function muse_private.space_page_guard() returns trigger language plpgsql set search_path = '' as $$
declare
 cur uuid := new.parent_id; nxt uuid; depth integer := 1; below integer;
begin
 while cur is not null loop
  if cur = new.id then raise exception 'A page can''t sit inside itself.' using errcode = '23514'; end if;
  select p.parent_id into nxt from public.space_pages p where p.id = cur and p.user_id = new.user_id and p.list_id = new.list_id;
  if not found then raise exception 'A subpage has to live in the same space as its parent.' using errcode = '23503'; end if;
  depth := depth + 1; cur := nxt;
  if depth > 5 then raise exception 'Pages can nest up to five levels.' using errcode = '23514'; end if;
 end loop;
 if tg_op = 'UPDATE' then
  if new.list_id <> old.list_id then raise exception 'Pages move between spaces with Move to…, not directly.' using errcode = '23514'; end if;
  with recursive sub as (
   select p.id, 0 as lvl from public.space_pages p where p.id = new.id
   union all
   select c.id, sub.lvl + 1 from public.space_pages c join sub on c.parent_id = sub.id where sub.lvl < 6)
  select max(lvl) into below from sub;
  if depth + coalesce(below, 0) > 5 then raise exception 'Pages can nest up to five levels.' using errcode = '23514'; end if;
 end if;
 return new;
end $$;
revoke all on function muse_private.space_page_guard() from public, anon;
create trigger space_pages_guard before insert or update of parent_id, list_id on public.space_pages for each row execute function muse_private.space_page_guard();

-- Which page content lives on (null = the main page, which is where everything written before pages lives).
alter table public.list_sections add column page_id uuid;
alter table public.list_sections add constraint list_sections_page_fk foreign key (user_id, list_id, page_id) references public.space_pages (user_id, list_id, id) on delete cascade deferrable initially immediate;
create index list_sections_page on public.list_sections (page_id) where page_id is not null;
alter table public.list_blocks add column page_id uuid;
alter table public.list_blocks add constraint list_blocks_page_fk foreign key (user_id, list_id, page_id) references public.space_pages (user_id, list_id, id) on delete cascade deferrable initially immediate;
create index list_blocks_page on public.list_blocks (page_id) where page_id is not null;
alter table public.list_items add column page_id uuid;
alter table public.list_items add constraint list_items_page_fk foreign key (user_id, list_id, page_id) references public.space_pages (user_id, list_id, id) on delete cascade deferrable initially immediate;
create index list_items_page on public.list_items (page_id) where page_id is not null;

alter table public.space_folders enable row level security;
alter table public.space_pages enable row level security;
revoke all on public.space_folders, public.space_pages from public, anon;
grant select, insert, update, delete on public.space_folders, public.space_pages to authenticated;
create policy owner_all on public.space_folders for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.space_pages for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create trigger space_pages_touch after insert or update or delete on public.space_pages for each row execute function muse_private.touch_list();
