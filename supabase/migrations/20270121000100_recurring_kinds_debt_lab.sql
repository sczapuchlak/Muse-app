-- Money: Recurring V2 (what a payment is, autopay, subscription audit), Cards V2 (Debt Lab plans) and Paychecks V2
-- (recurring bills planned automatically). Additive.
--
-- * recurring_commitments.kind / autopay / audit / audited_on: set only by the person. No existing record is classified
--   here: unset stays unset. Autopay is never evidence of a payment.
-- * debt_settings: the person's own payoff order and which cards they left out. Not a plan.
-- * debt_plans: a saved payoff plan with the snapshot it was projected from (balances, APRs, minimums), so progress can be
--   compared later. At most one is active; saving another ends the last one and keeps it. Plans never change a card,
--   payment, transaction or paycheck.
alter table public.recurring_commitments
  add column kind text check (kind in ('bill', 'subscription', 'other')),
  add column autopay boolean not null default false,
  add column audit text check (audit in ('keep', 'later')),
  add column audited_on date;

create table public.debt_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 custom_order uuid[] not null default '{}' check (cardinality(custom_order) <= 500),
 excluded_card_ids uuid[] not null default '{}' check (cardinality(excluded_card_ids) <= 500),
 updated_at timestamptz not null default now()
);
create table public.debt_plans (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 started_on date not null,
 ended_on date,
 strategy text not null check (strategy in ('avalanche', 'snowball', 'hybrid', 'custom')),
 extra_cents bigint not null check (extra_cents between 0 and 9007199254740991),
 monthly_cents bigint not null check (monthly_cents between 0 and 9007199254740991),
 interest_cents bigint check (interest_cents between 0 and 9007199254740991),
 debt_free_month text check (debt_free_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 hybrid_first_id uuid,
 custom_order uuid[] not null default '{}' check (cardinality(custom_order) <= 500),
 one_times jsonb not null default '[]' check (jsonb_typeof(one_times) = 'array' and jsonb_array_length(one_times) <= 100 and octet_length(one_times::text) <= 32768),
 cards jsonb not null check (jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) between 1 and 500 and octet_length(cards::text) <= 262144),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (ended_on is null or ended_on >= started_on)
);
create unique index debt_plans_one_active on public.debt_plans (user_id) where ended_on is null;
create index debt_plans_by_owner on public.debt_plans (user_id, created_at desc);

do $$ declare t text; begin
 foreach t in array array['debt_settings', 'debt_plans'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
 end loop;
end $$;

-- Saving a plan ends the active one and starts the new one in a single step, so a failure never leaves none or two.
create function public.save_debt_plan(p_plan jsonb) returns uuid language plpgsql security invoker set search_path = '' as $$
declare uid uuid := auth.uid(); pid uuid := (p_plan->>'id')::uuid; began date := (p_plan->>'startedOn')::date;
begin
 if uid is null then raise exception 'Sign in to save a plan' using errcode = '42501'; end if;
 update public.debt_plans set ended_on = greatest(began, started_on), updated_at = now() where user_id = uid and ended_on is null and id <> pid;
 insert into public.debt_plans (id, user_id, started_on, strategy, extra_cents, monthly_cents, interest_cents, debt_free_month, hybrid_first_id, custom_order, one_times, cards)
 values (pid, uid, began, p_plan->>'strategy', (p_plan->>'extraCents')::bigint, (p_plan->>'monthlyCents')::bigint, (p_plan->>'interestCents')::bigint, p_plan->>'debtFreeMonth', (p_plan->>'hybridFirstId')::uuid,
  coalesce((select array_agg(value::uuid) from jsonb_array_elements_text(p_plan->'customOrder')), '{}'), coalesce(p_plan->'oneTimes', '[]'), p_plan->'cards');
 return pid;
end $$;
revoke all on function public.save_debt_plan(jsonb) from public, anon;
grant execute on function public.save_debt_plan(jsonb) to authenticated;

-- Paychecks include what Recurring expects in their dates while auto_bills is on. Paychecks that already ended stay exactly
-- as they were planned; current and upcoming ones start including it.
alter table public.paychecks add column auto_bills boolean not null default false;
update public.paychecks set auto_bills = true where period_end >= current_date;

-- Every open Money tab holds the old state shape; a new revision makes it reload before it can save.
update public.money_versions set revision = revision + 1;

-- save_money / read_money carry the new recurring fields. Each change replaces one exact, unique fragment of the live
-- definitions and stops the migration if it is missing or repeated, so nothing else in them changes.
create function pg_temp.patch(src text, before text, after text) returns text language plpgsql as $$
declare n integer := (length(src) - length(replace(src, before, ''))) / length(before);
begin
  if n <> 1 then raise exception 'Money function changed shape: expected one %, found %', left(before, 80), n; end if;
  return replace(src, before, after);
end $$;
do $patch$
declare s text := pg_get_functiondef('public.save_money(bigint,uuid,jsonb)'::regprocedure);
  r text := pg_get_functiondef('public.read_money()'::regprocedure);
begin
  s := pg_temp.patch(s, $b$interval_count,interval_unit,show_in_bills) select r.id$b$, $a$interval_count,interval_unit,show_in_bills,kind,autopay,audit,audited_on) select r.id$a$);
  s := pg_temp.patch(s, $b$r.interval_unit,r.show_in_bills from jsonb_populate_record(null::public.recurring_commitments$b$, $a$r.interval_unit,r.show_in_bills,r.kind,r.autopay,r.audit,r.audited_on from jsonb_populate_record(null::public.recurring_commitments$a$);
  s := pg_temp.patch(s, $b$'show_in_bills',case when jsonb_typeof(item->'showInBills')='boolean' then item->'showInBills' else 'false'::jsonb end)) r on conflict(id)$b$,
                        $a$'show_in_bills',case when jsonb_typeof(item->'showInBills')='boolean' then item->'showInBills' else 'false'::jsonb end,'kind',item#>'{kind}','autopay',case when jsonb_typeof(item->'autopay')='boolean' then item->'autopay' else 'false'::jsonb end,'audit',item#>'{audit}','audited_on',item#>'{auditedOn}')) r on conflict(id)$a$);
  s := pg_temp.patch(s, $b$show_in_bills=excluded.show_in_bills,updated_at=clock_timestamp() where public.recurring_commitments.user_id=uid$b$,
                        $a$show_in_bills=excluded.show_in_bills,kind=excluded.kind,autopay=excluded.autopay,audit=excluded.audit,audited_on=excluded.audited_on,updated_at=clock_timestamp() where public.recurring_commitments.user_id=uid$a$);
  s := pg_temp.patch(s, $b$public.recurring_commitments.show_in_bills) is distinct from ($b$, $a$public.recurring_commitments.show_in_bills,public.recurring_commitments.kind,public.recurring_commitments.autopay,public.recurring_commitments.audit,public.recurring_commitments.audited_on) is distinct from ($a$);
  s := pg_temp.patch(s, $b$excluded.interval_unit,excluded.show_in_bills);$b$, $a$excluded.interval_unit,excluded.show_in_bills,excluded.kind,excluded.autopay,excluded.audit,excluded.audited_on);$a$);
  s := pg_temp.patch(s, $b$if item?'endDate' and item->>'endDate' is not null$b$, $a$if item?'auditedOn' and item->>'auditedOn' is not null and item->>'auditedOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Use explicit local calendar dates' using errcode='22023';end if;
 if item?'endDate' and item->>'endDate' is not null$a$);
  r := pg_temp.patch(r, $b$'showInBills',nullif(m.show_in_bills,false),'recurrence'$b$, $a$'showInBills',nullif(m.show_in_bills,false),'kind',m.kind,'autopay',nullif(m.autopay,false),'audit',m.audit,'auditedOn',m.audited_on,'recurrence'$a$);
  s := pg_temp.patch(s, $b$actual_cents,note,template_id) select r.id,r.user_id,r.captured_time_zone,r.position,r.name,r.received_date$b$, $a$actual_cents,note,template_id,auto_bills) select r.id,r.user_id,r.captured_time_zone,r.position,r.name,r.received_date$a$);
  s := pg_temp.patch(s, $b$r.note,r.template_id from jsonb_populate_record(null::public.paychecks$b$, $a$r.note,r.template_id,r.auto_bills from jsonb_populate_record(null::public.paychecks$a$);
  s := pg_temp.patch(s, $b$'template_id',item#>'{templateId}')) r on conflict(id) do update set position=excluded.position,name=excluded.name,received_date$b$,
                        $a$'template_id',item#>'{templateId}','auto_bills',case when jsonb_typeof(item->'autoBills')='boolean' then item->'autoBills' else 'false'::jsonb end)) r on conflict(id) do update set position=excluded.position,name=excluded.name,received_date$a$);
  s := pg_temp.patch(s, $b$template_id=excluded.template_id,updated_at=clock_timestamp() where public.paychecks.user_id=uid$b$, $a$template_id=excluded.template_id,auto_bills=excluded.auto_bills,updated_at=clock_timestamp() where public.paychecks.user_id=uid$a$);
  s := pg_temp.patch(s, $b$public.paychecks.template_id) is distinct from ($b$, $a$public.paychecks.template_id,public.paychecks.auto_bills) is distinct from ($a$);
  s := pg_temp.patch(s, $b$excluded.actual_cents,excluded.note,excluded.template_id);$b$, $a$excluded.actual_cents,excluded.note,excluded.template_id,excluded.auto_bills);$a$);
  r := pg_temp.patch(r, $b$'note',m.note,'templateId',m.template_id)) order by m.position,m.id) from public.paychecks$b$, $a$'note',m.note,'templateId',m.template_id,'autoBills',nullif(m.auto_bills,false))) order by m.position,m.id) from public.paychecks$a$);
  execute s;
  execute r;
end $patch$;
