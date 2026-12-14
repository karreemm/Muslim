-- Add opt-in search indexing for Sadaqa Jariyah memorial pages.
-- Default false keeps existing and new memorial pages noindex until the
-- creator explicitly opts in from the create form.
alter table public.sadaqa_garya_records
  add column if not exists indexable boolean not null default false;
