begin;

alter table public.settings
  add column if not exists paystack_fee_payer text not null default 'business'
  check (paystack_fee_payer in ('business', 'customer'));

-- Paystack owns the actual fee and adds it itself when customer pass-through is
-- enabled. The website must never gross up the order for a second fee.
update public.settings
set fee_rate = 0,
    fee_fixed = 0,
    fee_threshold = 0,
    fee_cap = 0
where id = true;

alter table public.settings drop constraint if exists settings_fee_rate_check;
alter table public.settings drop constraint if exists settings_fee_fixed_check;
alter table public.settings drop constraint if exists settings_fee_threshold_check;
alter table public.settings drop constraint if exists settings_fee_cap_check;
alter table public.settings add constraint settings_no_app_fee_rate check (fee_rate = 0);
alter table public.settings add constraint settings_no_app_fee_fixed check (fee_fixed = 0);
alter table public.settings add constraint settings_no_app_fee_threshold check (fee_threshold = 0);
alter table public.settings add constraint settings_no_app_fee_cap check (fee_cap = 0);

alter table public.orders
  add column if not exists paystack_fee_payer text not null default 'business'
  check (paystack_fee_payer in ('business', 'customer'));

create or replace function public.snapshot_paystack_fee_payer()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if coalesce(new.payment_method, 'paystack') = 'paystack' then
    select paystack_fee_payer into new.paystack_fee_payer
    from public.settings where id = true;
  else
    new.paystack_fee_payer := 'business';
  end if;
  return new;
end $$;

drop trigger if exists orders_snapshot_paystack_fee_payer on public.orders;
create trigger orders_snapshot_paystack_fee_payer
before insert on public.orders
for each row execute function public.snapshot_paystack_fee_payer();
revoke all on function public.snapshot_paystack_fee_payer() from public,anon,authenticated;

commit;
