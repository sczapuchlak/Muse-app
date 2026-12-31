-- Each section keeps its own width on the page (additive only: nothing existing is rewritten).
-- null = automatic: it shares the row when there's room. 'full' = the whole row, 'half' = beside its neighbour.
alter table public.list_sections add column if not exists width text check (width is null or width in ('half','full'));
