-- Spaces 2.0: read-only share links. Additive only.
--
-- A link opens one space (or one page, with or without its subpages) for anyone holding it, read-only, with no account.
-- The link carries a random 256-bit token made on Muse's server; only its SHA-256 hash is stored here, so the table
-- itself can't be used to open anything. The public page is rendered by Muse's server, which looks the hash up with
-- the server key and sends the visitor only a filtered copy (lib/lists/share.ts). Nothing here opens any table to
-- anonymous visitors: they never talk to the database.
--
-- Owners see and revoke their own links. Turning a link off is permanent; turning sharing on again makes a new one.

create table public.space_share_links (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 list_id uuid not null references public.lists on delete cascade,
 -- null: the whole space. Otherwise that page (and its subpages when include_subpages).
 page_id uuid references public.space_pages on delete cascade,
 include_subpages boolean not null default true,
 -- The theme the shared page wears (chosen when the link is made, so later changes to your own theme don't move it).
 theme text check (theme is null or theme ~ '^[a-z0-9-]{1,40}$'),
 -- Costs and budgets are hidden unless chosen for this link.
 show_costs boolean not null default false,
 token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 revoked_at timestamptz,
 last_viewed_at timestamptz
);
create index space_share_links_owner on public.space_share_links (user_id, list_id);

alter table public.space_share_links enable row level security;
revoke all on public.space_share_links from public, anon, authenticated, service_role;
grant select, insert on public.space_share_links to authenticated;
-- Owners may only revoke (set revoked_at); nothing else about a link changes after it's made.
grant update (revoked_at) on public.space_share_links to authenticated;
create policy owner_read on public.space_share_links for select to authenticated using ((select auth.uid()) = user_id);
create policy owner_make on public.space_share_links for insert to authenticated with check (
 (select auth.uid()) = user_id and revoked_at is null and last_viewed_at is null
 and exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid()))
 and (page_id is null or exists (select 1 from public.space_pages p where p.id = page_id and p.list_id = space_share_links.list_id and p.user_id = (select auth.uid())))
);
create policy owner_revoke on public.space_share_links for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and revoked_at is not null);

-- A page can stay out of every link to its space ("Not in shared links").
alter table public.space_pages add column share_hidden boolean not null default false;
-- A page added while a link that opens pages is on starts left out, so nothing new is ever shared without choosing to.
create or replace function public.space_page_starts_private() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if not new.share_hidden and exists (select 1 from public.space_share_links k where k.list_id = new.list_id and k.user_id = new.user_id and k.revoked_at is null and k.include_subpages) then new.share_hidden := true; end if;
 return new;
end $$;
revoke all on function public.space_page_starts_private() from public, anon, authenticated;
create trigger space_page_starts_private before insert on public.space_pages for each row execute function public.space_page_starts_private();
-- Moving a page never shares it by surprise: if its new place would open it on a live link that didn't open it before,
-- it starts left out there too.
create or replace function public.space_page_moves_private() returns trigger language plpgsql security definer set search_path = '' as $$
declare was uuid[]; now_in uuid[]; was_hidden boolean; now_hidden boolean;
begin
 if new.share_hidden or new.parent_id is not distinct from old.parent_id then return new; end if;
 with recursive up as (select p.id, p.parent_id, p.share_hidden from public.space_pages p where p.id = old.parent_id and p.user_id = new.user_id
   union select p.id, p.parent_id, p.share_hidden from public.space_pages p join up on p.id = up.parent_id where p.user_id = new.user_id)
  select coalesce(array_agg(id), '{}'), coalesce(bool_or(share_hidden), false) into was, was_hidden from up;
 with recursive up as (select p.id, p.parent_id, p.share_hidden from public.space_pages p where p.id = new.parent_id and p.user_id = new.user_id
   union select p.id, p.parent_id, p.share_hidden from public.space_pages p join up on p.id = up.parent_id where p.user_id = new.user_id)
  select coalesce(array_agg(id), '{}'), coalesce(bool_or(share_hidden), false) into now_in, now_hidden from up;
 if not now_hidden and exists (select 1 from public.space_share_links k where k.list_id = new.list_id and k.user_id = new.user_id and k.revoked_at is null and (
   -- the space's link, or one to a page above its new place
   (k.include_subpages and (k.page_id is null or k.page_id = any(now_in)) and (was_hidden or not (k.page_id is null or k.page_id = any(was))))
   -- or a link to this page (or one under it) that had stopped working because the old place was left out
   or (was_hidden and k.page_id in (with recursive down as (select new.id as id union select p.id from public.space_pages p join down on p.parent_id = down.id where p.user_id = new.user_id) select id from down)))
 ) then new.share_hidden := true; end if;
 return new;
end $$;
revoke all on function public.space_page_moves_private() from public, anon, authenticated;
create trigger space_page_moves_private before update of parent_id on public.space_pages for each row execute function public.space_page_moves_private();

-- What Muse's server may read for a visitor: only the space behind a link that is on, found by its hash. The server
-- key gets no access to the tables themselves, and nobody else may call these.
create or replace function public.open_space_share(hash text) returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'link', jsonb_build_object('user_id', k.user_id, 'page_id', k.page_id, 'include_subpages', k.include_subpages, 'theme', k.theme, 'show_costs', k.show_costs),
  'list', to_jsonb(l),
  'pages', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from public.space_pages p where p.list_id = l.id and p.user_id = k.user_id),
  'sections', (select coalesce(jsonb_agg(to_jsonb(s) order by s.position), '[]') from public.list_sections s where s.list_id = l.id and s.user_id = k.user_id),
  'blocks', (select coalesce(jsonb_agg(to_jsonb(b) order by b.position), '[]') from public.list_blocks b where b.list_id = l.id and b.user_id = k.user_id),
  'items', (select coalesce(jsonb_agg(to_jsonb(i) order by i.position), '[]') from public.list_items i where i.list_id = l.id and i.user_id = k.user_id),
  -- Only this period decides whether a repeating item is done.
  'events', (select coalesce(jsonb_agg(to_jsonb(e)), '[]') from public.list_item_events e where e.list_id = l.id and e.user_id = k.user_id and e.period_end >= current_date - 2),
  'time_zone', (select f.time_zone from public.profiles f where f.id = k.user_id))
 from public.space_share_links k join public.lists l on l.id = k.list_id and l.user_id = k.user_id
 where k.token_hash = hash and k.revoked_at is null and l.archived_at is null and not l.is_template
$$;
-- The quick check before a page or a photo is served: whose link it is, and which pages are left out.
create or replace function public.space_share_gate(hash text) returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('user_id', k.user_id, 'page_id', k.page_id,
  'pages', case when k.page_id is null then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'list_id', p.list_id, 'parent_id', p.parent_id, 'title', '', 'share_hidden', p.share_hidden)), '[]') from public.space_pages p where p.list_id = l.id and p.user_id = k.user_id) end)
 from public.space_share_links k join public.lists l on l.id = k.list_id and l.user_id = k.user_id
 where k.token_hash = hash and k.revoked_at is null and l.archived_at is null and not l.is_template
$$;
-- "Last opened", at most once a minute. Nothing about the visitor is kept.
create or replace function public.note_space_share_view(hash text) returns void language sql security definer set search_path = '' as $$
 update public.space_share_links set last_viewed_at = now() where token_hash = hash and revoked_at is null and (last_viewed_at is null or last_viewed_at < now() - interval '1 minute')
$$;
revoke all on function public.open_space_share(text), public.space_share_gate(text), public.note_space_share_view(text) from public, anon, authenticated;
grant execute on function public.open_space_share(text), public.space_share_gate(text), public.note_space_share_view(text) to service_role;
