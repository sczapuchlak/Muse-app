-- Apple Health daily summaries (Muse for iPhone). Additive and owner-only, the same shape as nutrition_days.
--
-- * health_daily_metrics: one number per local date and metric, computed on the iPhone from HealthKit samples the
--   owner allowed Muse to read. Minimal retention: aggregates only. No raw samples, sample UUIDs, device names,
--   workout routes, heart data or timestamps finer than the day are stored here; the device keeps its own ledger.
--   `sources` is the short list of app names that contributed (e.g. "Apple Watch", "Muse"), for "from Health" labels.
-- * health_settings: which metrics the owner chose to sync, and the water direction. Nothing syncs until a row exists.
--
-- Muse Web only reads these. Deleting a metric on the phone, or turning a metric off, deletes its rows.
create table public.health_daily_metrics (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 local_date date not null,
 metric text not null check (metric in ('steps', 'workouts', 'water', 'sleep', 'mindful', 'activeEnergy', 'exerciseMinutes')),
 value numeric(10,1) not null check (value >= 0 and value <= 1000000),
 unit text not null check (unit in ('count', 'ml', 'min', 'kcal')),
 sample_count integer not null default 0 check (sample_count between 0 and 100000),
 sources text[] not null default '{}' check (cardinality(sources) <= 12),
 time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
 synced_at timestamptz not null default now(),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key (user_id, local_date, metric),
 -- Each metric has exactly one canonical unit (native/src/health/types.ts CANONICAL_UNIT).
 check ((metric = 'steps' and unit = 'count') or (metric = 'water' and unit = 'ml') or (metric = 'activeEnergy' and unit = 'kcal')
  or (metric in ('workouts', 'sleep', 'mindful', 'exerciseMinutes') and unit = 'min'))
);
create index health_daily_metrics_recent on public.health_daily_metrics (user_id, metric, local_date desc);

create table public.health_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 metrics text[] not null default '{}' check (metrics <@ array['steps', 'workouts', 'water', 'sleep', 'mindful', 'activeEnergy', 'exerciseMinutes']::text[]),
 -- 'off' | 'import' (other apps → Muse) | 'export' (Muse → Health) | 'both'
 water_direction text not null default 'off' check (water_direction in ('off', 'import', 'export', 'both')),
 updated_at timestamptz not null default now()
);

create trigger touch_health_daily_metrics before update on public.health_daily_metrics for each row execute function muse_private.touch_collection_record();
do $$ declare t text; begin
 foreach t in array array['health_daily_metrics', 'health_settings'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
 end loop;
end $$;
