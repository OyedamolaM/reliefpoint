begin;

alter table public.shipping_zones
  add column if not exists country text not null default 'Nigeria';

alter table public.shipping_zones
  drop constraint if exists shipping_zones_state_lga_area_key;

alter table public.shipping_zones
  add constraint shipping_zones_country_state_lga_area_key
  unique(country, state, lga, area);

commit;
