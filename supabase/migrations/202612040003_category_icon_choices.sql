begin;

alter table public.categories
  drop constraint if exists categories_icon_check;

alter table public.categories
  add constraint categories_icon_check
  check (icon in (
    'auto','pill','prescription','wellness','beauty','baby','devices','drinks',
    'personal-care','oral-care','first-aid','household','pain-relief','allergy',
    'digestive','sexual-health','healthy-food','herbs','fitness','laboratory',
    'tests','vaccination','mental-health','eye-care','heart-health','family-care',
    'immune-support','natural-wellness','healthy-grains','pharmacy-care','safety-care',
    'malaria','respiratory','topicals','family-planning','muscle-builders','diagnostics',
    'surgicals','cold-flu','eye-ear','multivitamins'
  ));

commit;
