-- The Year Ahead and page previews (additive only: nothing existing is rewritten).
-- `page_view`: how a space's page previews show on its overview; null = grid.
alter table public.lists add column if not exists page_view text
  check (page_view is null or page_view in ('grid', 'list', 'compact'));
-- `pages_title`: the owner's own heading over those previews ("Gatherings"); null = worked out from the page names.
alter table public.lists add column if not exists pages_title text
  check (pages_title is null or char_length(pages_title) between 1 and 60);
-- `opens_month`: a month section ("2027-03") that opens by itself during that month.
alter table public.list_sections add column if not exists opens_month text
  check (opens_month is null or opens_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
