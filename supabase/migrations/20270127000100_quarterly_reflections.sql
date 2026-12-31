-- Life Atlas: a Reflection can cover a quarter, as Intentions already can. Widens one check; no row is read or changed.
-- Level 10 ratings stay weekly, monthly or yearly: a quarter shows the average of its ratings.
alter table public.reflection_reviews drop constraint if exists reflection_reviews_period_check;
alter table public.reflection_reviews add constraint reflection_reviews_period_check check (period in ('week', 'month', 'quarter', 'year'));
