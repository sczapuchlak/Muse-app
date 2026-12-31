-- Page tiles on a space's overview (additive only: nothing existing is rewritten).
-- null = automatic: shown on phones, where the page list isn't beside the page. true = always, false = never.
alter table public.lists add column if not exists page_tiles boolean;
