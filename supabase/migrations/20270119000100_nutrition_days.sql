-- Wellness: optional daily nutrition totals (Weekly Wellness V2). Additive and owner-only, the same shape as steps.
--
-- * nutrition_days: what the owner typed for one local date. Each field is independent and may be unknown (null); a row
--   always holds at least one. This is NOT derived from meals: planned meals keep their own optional nutrition and are
--   never copied here, so "entered" and "planned from meals" stay two named sources.
-- * nutrition_settings: whether the rows are shown, and optional daily targets. Hidden until asked for.
create table public.nutrition_days (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 local_date date not null,
 calories integer check (calories between 0 and 20000),
 protein numeric(6,1) check (protein between 0 and 2000),
 carbs numeric(6,1) check (carbs between 0 and 2000),
 fat numeric(6,1) check (fat between 0 and 2000),
 captured_time_zone text not null default 'UTC' check (char_length(captured_time_zone) between 1 and 64),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key (user_id, local_date),
 check (num_nonnulls(calories, protein, carbs, fat) > 0)
);
create table public.nutrition_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 shown boolean not null default false,
 calories integer check (calories between 1 and 20000),
 protein numeric(6,1) check (protein between 1 and 2000),
 carbs numeric(6,1) check (carbs between 1 and 2000),
 fat numeric(6,1) check (fat between 1 and 2000),
 updated_at timestamptz not null default now()
);

create trigger touch_nutrition_days before update on public.nutrition_days for each row execute function muse_private.touch_collection_record();
do $$ declare t text; begin
 foreach t in array array['nutrition_days', 'nutrition_settings'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
 end loop;
end $$;
