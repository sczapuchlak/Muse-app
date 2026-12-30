-- Spaces 2.0: your own section and page templates. Additive only.
--
-- A template is a saved snapshot (its sections, blocks, checklist items and, for a page, its subpages), stored as one
-- JSON document. Using it builds an independent copy with new ids: nothing links back to where it was saved from, so
-- editing a template or its source never changes the other. Whole-space templates keep using lists.is_template.
-- Photos in a template share files with their source; the app counts templates before it ever removes a file.

create table public.space_templates (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 kind text not null check (kind in ('section', 'page')),
 name text not null check (char_length(btrim(name)) between 1 and 80),
 icon text check (icon is null or char_length(icon) between 1 and 40),
 -- true: what was written came along; false: the layout and card fields only.
 filled boolean not null default false,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 1048576),
 position integer not null default 0 check (position >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index space_templates_owner on public.space_templates (user_id, kind, position);

alter table public.space_templates enable row level security;
revoke all on public.space_templates from public, anon;
grant select, insert, update, delete on public.space_templates to authenticated;
create policy owner_all on public.space_templates for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
