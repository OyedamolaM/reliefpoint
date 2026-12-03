begin;

alter table public.categories
  add column if not exists icon text not null default 'auto'
  check (icon in (
    'auto','pill','prescription','wellness','beauty','baby','devices','drinks',
    'personal-care','oral-care','first-aid','household'
  ));

commit;
