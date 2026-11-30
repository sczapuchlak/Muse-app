-- READ-ONLY check for 20270120000100_no_spend.sql (Money → Spending: No-Spend Challenge).
-- Run on staging first, then production after its push:  supabase db query --linked -f scripts/verify-hosted-no-spend.sql
with t(name) as (values ('no_spend_days'),('no_spend_settings')), checks(item, ok) as (
  select 'applied: migration recorded', exists(select 1 from supabase_migrations.schema_migrations where version='20270120000100')
  union all select 'table and RLS: '||name, coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.'||name)),false) from t
  union all select 'four owner policies: '||name, (select count(*)=4 from pg_policies where schemaname='public' and tablename=name and roles='{authenticated}' and coalesce(qual,with_check) like '%auth.uid()%user_id%') from t
  union all select 'no anon access: '||name, not has_table_privilege('anon','public.'||name,'select,insert,update,delete') from t
  union all select 'one answer per person and date', exists(select 1 from pg_constraint where conrelid='public.no_spend_days'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (user_id, local_date)')
)
select item, ok from checks;
