-- READ-ONLY check for 20270121000100_recurring_kinds_debt_lab.sql (Money V2: Recurring, Paychecks, Debt Lab).
-- Run on staging first, then production after its push:  supabase db query --linked -f scripts/verify-hosted-money-v2.sql
with t(name) as (values ('debt_settings'),('debt_plans')), checks(item, ok) as (
  select 'applied: migration recorded', exists(select 1 from supabase_migrations.schema_migrations where version='20270121000100')
  union all select 'table and RLS: '||name, coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.'||name)),false) from t
  union all select 'four owner policies: '||name, (select count(*)=4 from pg_policies where schemaname='public' and tablename=name and roles='{authenticated}' and coalesce(qual,with_check) like '%auth.uid()%user_id%') from t
  union all select 'no anon access: '||name, not has_table_privilege('anon','public.'||name,'select,insert,update,delete') from t
  union all select 'one active plan per person', exists(select 1 from pg_indexes where indexname='debt_plans_one_active')
  union all select 'recurring columns', (select count(*)=4 from information_schema.columns where table_name='recurring_commitments' and column_name in ('kind','autopay','audit','audited_on'))
  union all select 'paychecks.auto_bills', exists(select 1 from information_schema.columns where table_name='paychecks' and column_name='auto_bills')
  union all select 'save_money carries them', pg_get_functiondef('public.save_money(bigint,uuid,jsonb)'::regprocedure) like '%auto_bills=excluded.auto_bills%' and pg_get_functiondef('public.save_money(bigint,uuid,jsonb)'::regprocedure) like '%audited_on=excluded.audited_on%'
  union all select 'read_money returns them', pg_get_functiondef('public.read_money()'::regprocedure) like '%''autoBills''%' and pg_get_functiondef('public.read_money()'::regprocedure) like '%''autopay''%'
  union all select 'save_debt_plan: no anon', not has_function_privilege('anon','public.save_debt_plan(jsonb)','execute')
)
select item, ok from checks;
