-- Life Atlas: themes across Intentions and Reflections, read by AI only when the person asks (approved Dec 31, 2026).
-- Additive: two new tables and one wider check. No existing row is read or changed.

-- The person's own agreement (separate from Journal's AI) and the entries they keep out of it.
create table public.atlas_ai_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 agreed_at timestamptz,
 left_out text[] not null default '{}' check (cardinality(left_out) <= 1000),
 updated_at timestamptz not null default now()
);

-- One result per period. It holds the AI's words and the ids of the entries behind them, never a copy of an entry.
create table public.atlas_themes (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 period text not null check (period in ('month','quarter','year')),
 period_start date not null,
 data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
 -- What was read, so an unchanged period is never paid for twice.
 fingerprint text not null check (char_length(fingerprint) <= 80),
 entries integer not null default 0,
 model text not null check (char_length(model) <= 80),
 created_at timestamptz not null default now(),
 unique (user_id, period, period_start)
);

alter table public.atlas_ai_settings enable row level security;
alter table public.atlas_themes enable row level security;
revoke all on public.atlas_ai_settings, public.atlas_themes from public, anon, authenticated;
grant select, insert, update, delete on public.atlas_ai_settings to authenticated;
grant select, insert, update, delete on public.atlas_themes to authenticated;
grant select, insert, update, delete on public.atlas_ai_settings, public.atlas_themes to service_role;
create policy owner_all on public.atlas_ai_settings for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_all on public.atlas_themes for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- It shares the one monthly AI budget, under its own name in the usage log.
alter table public.journal_ai_usage drop constraint if exists journal_ai_usage_kind_check;
alter table public.journal_ai_usage add constraint journal_ai_usage_kind_check check (kind in ('reply','opening','analysis','report','test','themes'));
