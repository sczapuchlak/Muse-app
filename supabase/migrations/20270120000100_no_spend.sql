-- Money → Spending: the No-Spend Challenge. Additive and owner-only, the same shape as steps and nutrition totals.
--
-- * no_spend_days: what the owner confirmed for one local date, and an optional note. No row (or a null outcome) means
--   "not marked yet", never an automatic success. Independent of transactions: marking a day never changes a purchase,
--   and editing or deleting a purchase never changes a day.
-- * no_spend_settings: whether the challenge is on, when it began, and what does not break a no-spend day. Categories
--   are referenced by id only (no copies); an id whose category was deleted is simply ignored.
create table public.no_spend_days (
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 local_date date not null,
 outcome text check (outcome in ('no_spend', 'spent')),
 note text check (char_length(btrim(note)) between 1 and 500),
 captured_time_zone text not null default 'UTC' check (char_length(captured_time_zone) between 1 and 64),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key (user_id, local_date),
 check (num_nonnulls(outcome, note) > 0)
);
create table public.no_spend_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 enabled boolean not null default false,
 started_on date,
 suggestions boolean not null default true,
 exclude_bills boolean not null default true,
 excluded_category_ids uuid[] not null default '{}' check (cardinality(excluded_category_ids) <= 500),
 excluded_subcategory_ids uuid[] not null default '{}' check (cardinality(excluded_subcategory_ids) <= 2000),
 intention text check (char_length(btrim(intention)) between 1 and 280),
 updated_at timestamptz not null default now()
);

create trigger touch_no_spend_days before update on public.no_spend_days for each row execute function muse_private.touch_collection_record();
do $$ declare t text; begin
 foreach t in array array['no_spend_days', 'no_spend_settings'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
 end loop;
end $$;
