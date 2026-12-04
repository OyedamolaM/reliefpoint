begin;

alter table public.orders
  add column if not exists authorization_access_code text;

commit;
