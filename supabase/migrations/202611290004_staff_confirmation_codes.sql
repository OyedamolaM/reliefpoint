-- Let authenticated staff retrieve the current handover code from the order page.
-- The table remains unavailable to browser roles; server handlers enforce staff access.
begin;

alter table public.delivery_confirmation_codes
  add column code_value text check(code_value is null or code_value ~ '^[0-9]{6}$');

create function public.clear_confirmed_delivery_code() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
  if new.confirmed_at is not null then
    new.code_value:=null;
  end if;
  return new;
end $$;
revoke all on function public.clear_confirmed_delivery_code() from public,anon,authenticated;
create trigger clear_confirmed_delivery_code_on_confirmation
before update of confirmed_at on public.delivery_confirmation_codes
for each row execute function public.clear_confirmed_delivery_code();

commit;
