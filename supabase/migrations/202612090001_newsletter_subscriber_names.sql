begin;

alter table public.newsletter_subscriptions
  add column if not exists name text;

alter table public.newsletter_subscriptions
  drop constraint if exists newsletter_subscriptions_name_check;
alter table public.newsletter_subscriptions
  add constraint newsletter_subscriptions_name_check
  check (name is null or char_length(trim(name)) between 2 and 100);

commit;
