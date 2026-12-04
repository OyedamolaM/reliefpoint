begin;

alter table public.categories
  add column if not exists icon_image text not null default '';

commit;
