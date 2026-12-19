-- Apple Health in Muse (Muse for iPhone reads Health; nothing is written to Health). Additive and owner-only.
--
-- * health_daily_metrics: one number per local date and Health type, computed on the iPhone from the samples the
--   owner allowed Muse to read. Minimal retention: daily totals only. No raw samples, sample ids, device names,
--   workout routes or times finer than the day are stored. `metric` is Muse's key for the Health type
--   (lib/health/catalog.ts: "steps", "protein", "mindful", "workout:walking", "workout:any", …), `unit` its
--   canonical unit. `sources` is the short list of app names that contributed, for "from Apple Health" labels.
-- * Rituals may connect to Apple Health: connection metric 'health' with typeId = that key and a goal (threshold).
--   Same validator as 20261228000100 with 'health' added; the ritual's own type still decides what fits.
--
-- Muse Web only reads these. Disconnecting a Health type on the phone deletes its rows.
create table public.health_daily_metrics (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 local_date date not null,
 metric text not null check (metric ~ '^[a-z][a-zA-Z0-9:._-]{0,63}$'),
 value numeric(14,2) not null check (value >= 0 and value <= 100000000),
 unit text not null check (unit ~ '^[a-zA-Z%/]{1,12}$'),
 sample_count integer not null default 0 check (sample_count between 0 and 1000000),
 sources text[] not null default '{}' check (cardinality(sources) <= 12),
 time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
 synced_at timestamptz not null default now(),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key (user_id, local_date, metric)
);
create index health_daily_metrics_recent on public.health_daily_metrics (user_id, metric, local_date desc);

create trigger touch_health_daily_metrics before update on public.health_daily_metrics for each row execute function muse_private.touch_collection_record();
alter table public.health_daily_metrics enable row level security;
revoke all on public.health_daily_metrics from public, anon, authenticated;
grant select, insert, update, delete on public.health_daily_metrics to authenticated, service_role;
create policy owner_read on public.health_daily_metrics for select to authenticated using ((select auth.uid()) = user_id);
create policy owner_insert on public.health_daily_metrics for insert to authenticated with check ((select auth.uid()) = user_id);
create policy owner_update on public.health_daily_metrics for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_delete on public.health_daily_metrics for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function muse_private.valid_ritual_connection(c jsonb,tracking text) returns boolean language sql immutable set search_path='' as $$
 select c is null or c='null'::jsonb or (
  jsonb_typeof(c)='object'
  and not exists(select 1 from jsonb_object_keys(c) k where k not in ('metric','since','category','typeId','unit','threshold','followGoal'))
  and c->>'metric' in ('water','workouts','workout-minutes','reading-minutes','reading-pages','books-finished','tasks-completed','journal-days','health')
  and coalesce(c->>'since','') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  and (c->'category' is null or c->>'category' in ('strength','cardio','mobility','other'))
  and (c->'unit' is null or c->>'unit' in ('oz','mL'))
  and (c->'typeId' is null or (jsonb_typeof(c->'typeId')='string' and length(c->>'typeId') between 1 and 80))
  and (c->>'metric'<>'health' or coalesce(c->>'typeId','') ~ '^[a-z][a-zA-Z0-9:._-]{0,63}$')
  and (c->'threshold' is null or (jsonb_typeof(c->'threshold')='number' and (c->>'threshold')::numeric>0 and (c->>'threshold')::numeric<=1000000))
  and (c->'followGoal' is null or (jsonb_typeof(c->'followGoal')='boolean' and c->>'metric'='water'))
  and case tracking
   when 'duration' then c->>'metric' in ('workout-minutes','reading-minutes','health')
   when 'weekly-target' then c->>'metric' in ('workouts','books-finished','tasks-completed','journal-days','health')
   else true end)
$$;
