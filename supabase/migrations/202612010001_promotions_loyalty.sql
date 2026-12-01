begin;

create table public.promotion_campaigns (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check(code ~ '^[A-Z0-9_-]{3,32}$'),
  description text not null default '' check(length(description)<=200),
  discount_type text not null check(discount_type in ('percent','fixed')),
  discount_value integer not null check(discount_value>0),
  minimum_subtotal bigint not null default 0 check(minimum_subtotal>=0),
  maximum_discount bigint check(maximum_discount is null or maximum_discount>0),
  usage_limit integer check(usage_limit is null or usage_limit>0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default false,
  created_by uuid references auth.users,
  created_at timestamptz not null default now(),
  check(ends_at is null or ends_at>starts_at),
  check((discount_type='percent' and discount_value<=10000) or discount_type='fixed')
);
create index promotion_campaigns_active on public.promotion_campaigns(active,starts_at,ends_at);

create table public.loyalty_program (
  id boolean primary key default true check(id),
  enabled boolean not null default false,
  earn_spend_kobo bigint not null default 0 check(earn_spend_kobo>=0),
  earn_points integer not null default 0 check(earn_points>=0),
  redeem_points integer not null default 0 check(redeem_points>=0),
  redeem_value_kobo bigint not null default 0 check(redeem_value_kobo>=0),
  max_redeem_percent integer not null default 0 check(max_redeem_percent between 0 and 100),
  expiry_days integer check(expiry_days is null or expiry_days between 1 and 3650),
  updated_at timestamptz not null default now()
);
insert into public.loyalty_program(id) values(true) on conflict(id) do nothing;

create table public.loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users on delete cascade,
  points integer not null check(points<>0),
  reason text not null check(length(reason) between 2 and 250),
  order_id uuid references public.orders on delete set null,
  actor uuid references auth.users,
  request_id uuid unique,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index loyalty_ledger_customer on public.loyalty_ledger(customer_id,created_at desc);
alter table public.promotion_campaigns enable row level security;
alter table public.loyalty_program enable row level security;
alter table public.loyalty_ledger enable row level security;
revoke all on public.promotion_campaigns,public.loyalty_program,public.loyalty_ledger from public,anon,authenticated;
grant all on public.promotion_campaigns,public.loyalty_program,public.loyalty_ledger to service_role;

alter table public.orders
  add column promo_code text not null default '',
  add column promo_discount bigint not null default 0 check(promo_discount>=0),
  add column loyalty_points_redeemed integer not null default 0 check(loyalty_points_redeemed>=0),
  add column loyalty_discount bigint not null default 0 check(loyalty_discount>=0),
  add column loyalty_eligible_kobo bigint not null default 0 check(loyalty_eligible_kobo>=0);
do $$
declare c record;
begin
  for c in select conname from pg_constraint
    where conrelid='public.orders'::regclass and contype='c'
      and pg_get_constraintdef(oid) ilike '%total%subtotal%delivery%processing%'
  loop
    execute format('alter table public.orders drop constraint %I',c.conname);
  end loop;
end $$;
alter table public.orders add constraint orders_total_check
  check(total=subtotal+delivery+processing-promo_discount-loyalty_discount and total>=0);

create function public.customer_loyalty_balance(p_customer uuid) returns integer
language sql stable security definer set search_path=public,pg_temp as $$
  select greatest(0,
    coalesce((select sum(points) from loyalty_ledger where customer_id=p_customer and (expires_at is null or expires_at>now())),0)
    -coalesce((select sum(loyalty_points_redeemed) from orders where user_id=p_customer and payment_status='pending' and not reservation_released and reservation_expires>now() and fulfillment_status<>'cancelled'),0)
  )::integer;
$$;
revoke all on function public.customer_loyalty_balance(uuid) from public,anon,authenticated;
grant execute on function public.customer_loyalty_balance(uuid) to service_role;

create or replace function public.quote_with_rewards(
  p_items jsonb,p_zone uuid,p_promo text default '',p_points integer default 0,p_user uuid default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare q jsonb; s settings; c promotion_campaigns; sub bigint; promo bigint:=0; loyalty bigint:=0; redeemed integer:=0;
 base bigint; lo bigint; hi bigint; mid bigint; fee bigint; available integer:=0; lp loyalty_program;
begin
  q:=calculate_quote(p_items,p_zone); sub:=(q->>'subtotal')::bigint;
  if coalesce(p_points,0)<0 then raise exception 'LOYALTY_POINTS_INVALID'; end if;
  if p_user is not null then
    select coalesce(sum(points),0)::integer into available from loyalty_ledger where customer_id=p_user and (expires_at is null or expires_at>now());
    select available-coalesce(sum(o.loyalty_points_redeemed),0)::integer into available from orders o where o.user_id=p_user and o.payment_status='pending' and not o.reservation_released and o.reservation_expires>now() and o.fulfillment_status<>'cancelled';
  end if;
  if coalesce(nullif(trim(p_promo),''),'')<>'' then
    if coalesce(p_points,0)>0 then raise exception 'DISCOUNT_STACKING_NOT_ALLOWED'; end if;
    select * into c from promotion_campaigns where code=upper(trim(p_promo)) for share;
    if c.id is null or not c.active or c.starts_at>now() or (c.ends_at is not null and c.ends_at<=now()) then raise exception 'PROMO_UNAVAILABLE'; end if;
    if sub<c.minimum_subtotal then raise exception 'PROMO_MINIMUM_NOT_MET'; end if;
    if c.usage_limit is not null and (select count(*) from orders o where o.promo_code=c.code and (o.payment_status in ('paid','partially_refunded','refunded') or (o.payment_status='pending' and not o.reservation_released and o.reservation_expires>now() and o.fulfillment_status<>'cancelled')))>=c.usage_limit then raise exception 'PROMO_LIMIT_REACHED'; end if;
    promo:=case when c.discount_type='percent' then floor(sub*c.discount_value::numeric/10000)::bigint else c.discount_value::bigint end;
    if c.maximum_discount is not null then promo:=least(promo,c.maximum_discount); end if;
    promo:=least(promo,sub);
  end if;
  if p_points>0 then
    if p_user is null then raise exception 'LOYALTY_SIGNIN_REQUIRED'; end if;
    select * into lp from loyalty_program where id=true;
    if not coalesce(lp.enabled,false) or lp.redeem_points<=0 or lp.redeem_value_kobo<=0 or lp.max_redeem_percent<=0 then raise exception 'LOYALTY_REDEMPTION_UNAVAILABLE'; end if;
    if p_points>available then raise exception 'LOYALTY_BALANCE_LOW'; end if;
    loyalty:=floor(p_points::numeric*lp.redeem_value_kobo/lp.redeem_points)::bigint;
    loyalty:=least(loyalty,floor((sub-promo)*lp.max_redeem_percent/100)::bigint,sub-promo);
    redeemed:=least(p_points,floor(loyalty::numeric*lp.redeem_points/lp.redeem_value_kobo)::integer);
    loyalty:=floor(redeemed::numeric*lp.redeem_value_kobo/lp.redeem_points)::bigint;
  end if;
  select * into s from settings where id=true;
  base:=sub-promo-loyalty+(q->>'delivery')::bigint;
  lo:=base; hi:=least(base+s.fee_cap,s.fee_threshold-1);
  if base<s.fee_threshold then
    while lo<hi loop mid:=(lo+hi)/2; fee:=least(s.fee_cap,ceil(mid*s.fee_rate::numeric/10000)::bigint); if mid-fee>=base then hi:=mid; else lo:=mid+1; end if; end loop;
    fee:=least(s.fee_cap,ceil(lo*s.fee_rate::numeric/10000)::bigint);
    if lo-fee>=base then return q||jsonb_build_object('processing',lo-base,'total',lo,'promo_discount',promo,'promo_code',case when promo>0 then c.code else '' end,'points_redeemed',redeemed,'loyalty_discount',loyalty,'points_balance',available); end if;
  end if;
  lo:=greatest(base,s.fee_threshold); hi:=base+s.fee_cap;
  while lo<hi loop mid:=(lo+hi)/2; fee:=least(s.fee_cap,ceil(mid*s.fee_rate::numeric/10000)::bigint+case when mid>=s.fee_threshold then s.fee_fixed else 0 end); if mid-fee>=base then hi:=mid; else lo:=mid+1; end if; end loop;
  return q||jsonb_build_object('processing',lo-base,'total',lo,'promo_discount',promo,'promo_code',case when promo>0 then c.code else '' end,'points_redeemed',redeemed,'loyalty_discount',loyalty,'points_balance',available);
end $$;
revoke all on function public.quote_with_rewards(jsonb,uuid,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.quote_with_rewards(jsonb,uuid,text,integer,uuid) to service_role;

-- Create order totals and reward reservations atomically; existing order/payment flow remains intact.
create or replace function public.begin_checkout(p_input jsonb,p_user uuid,p_guest text,p_test boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare q jsonb; o orders; s settings; i record; b record; left_qty integer; take_qty integer; p products; promo text;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_input->>'request_id',0));
 select * into o from orders where request_id=(p_input->>'request_id')::uuid;
 if o.id is not null then
  if (p_user is not null and o.user_id=p_user) or (p_guest is not null and o.guest_hash=p_guest) then return to_jsonb(o); end if;
  raise exception 'ORDER_UNAVAILABLE';
 end if;
 select * into s from settings where id=true;
 if not s.checkout_enabled or (not p_test and (not s.launch_approved or s.worker_last_success is null or s.worker_last_success<now()-interval '10 minutes' or coalesce(s.public_data->>'privacy_text','')='' or coalesce(s.public_data->>'shipping_text','')='' or coalesce(s.public_data->>'refund_text','')='' or s.refund_fee_policy is null or s.prescription_retention_days is null or coalesce(s.public_data->>'address','')='' or coalesce(s.public_data->>'opening_hours','')='' or coalesce(s.public_data->>'pcn_logo','')='')) then raise exception 'CHECKOUT_UNAVAILABLE'; end if;
 promo:=upper(trim(coalesce(p_input->>'promo_code','')));
 if promo<>'' then perform 1 from promotion_campaigns where code=promo for update; end if;
 if coalesce((p_input->>'points_to_redeem')::integer,0)>0 then
  if p_user is null then raise exception 'LOYALTY_SIGNIN_REQUIRED'; end if;
  perform 1 from profiles where id=p_user for update;
 end if;
 perform id from products where id in(select (value->>'id')::uuid from jsonb_array_elements(p_input->'items')) order by id for update;
 q:=quote_with_rewards(p_input->'items',(p_input->>'zone_id')::uuid,promo,coalesce((p_input->>'points_to_redeem')::integer,0),p_user);
 insert into orders(reference,request_id,user_id,guest_hash,contact,zone_snapshot,subtotal,delivery,processing,total,fee_snapshot,needs_prescription,prescription_status,test_mode,allow_stock_shortfall,promo_code,promo_discount,loyalty_points_redeemed,loyalty_discount,loyalty_eligible_kobo)
 values('RP-'||replace(gen_random_uuid()::text,'-',''),(p_input->>'request_id')::uuid,p_user,p_guest,p_input->'contact',(select to_jsonb(z) from shipping_zones z where id=(p_input->>'zone_id')::uuid),(q->>'subtotal')::bigint,(q->>'delivery')::bigint,(q->>'processing')::bigint,(q->>'total')::bigint,jsonb_build_object('rate',s.fee_rate,'fixed',s.fee_fixed,'threshold',s.fee_threshold,'cap',s.fee_cap),(q->>'prescription')::boolean,case when (q->>'prescription')::boolean then 'awaiting_upload' else 'not_required' end,p_test,true,coalesce(q->>'promo_code',''),(q->>'promo_discount')::bigint,(q->>'points_redeemed')::integer,(q->>'loyalty_discount')::bigint,greatest(0,(q->>'subtotal')::bigint-(q->>'promo_discount')::bigint-(q->>'loyalty_discount')::bigint)) returning * into o;
 for i in select * from jsonb_to_recordset(p_input->'items') as x(id uuid,quantity integer) loop
  select * into p from products where id=i.id;
  insert into order_items(order_id,product_id,name,quantity,price_kobo,prescription) values(o.id,p.id,p.name,i.quantity,coalesce(p.discount_price_kobo,p.price_kobo),p.prescription);
  left_qty:=i.quantity;
  for b in select * from inventory_batches where product_id=i.id and expires_on>current_date and quantity>reserved order by expires_on,id for update loop
   take_qty:=least(left_qty,b.quantity-b.reserved); update inventory_batches set reserved=reserved+take_qty where id=b.id;
   insert into stock_reservations values(o.id,b.id,take_qty); left_qty:=left_qty-take_qty; exit when left_qty=0;
  end loop;
  update order_items set stock_shortfall=left_qty where order_id=o.id and product_id=i.id;
 end loop;
 insert into payments(order_id,reference,expected_amount) values(o.id,o.reference,o.total);
 return to_jsonb(o);
end $$;

create function public.award_order_loyalty() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare lp loyalty_program; points bigint; prior integer; target integer; spent_prior integer; spent_target integer; expiry timestamptz;
begin
 if new.user_id is null then return new; end if;
 select * into lp from loyalty_program where id=true;
 if not coalesce(lp.enabled,false) or lp.earn_spend_kobo<=0 or lp.earn_points<=0 then return new; end if;
 if new.payment_status in ('paid','partially_refunded') and old.payment_status not in ('paid','partially_refunded') then
  target:=floor(new.loyalty_eligible_kobo::numeric/lp.earn_spend_kobo)*lp.earn_points;
  if target>0 then
   expiry:=case when lp.expiry_days is null then null else now()+make_interval(days=>lp.expiry_days) end;
   insert into loyalty_ledger(customer_id,points,reason,order_id,expires_at)
   values(new.user_id,target,'Points earned from order '||coalesce(new.public_reference,new.reference),new.id,expiry)
   on conflict do nothing;
  end if;
  if new.loyalty_points_redeemed>0 then
   insert into loyalty_ledger(customer_id,points,reason,order_id)
   values(new.user_id,-new.loyalty_points_redeemed,'Points used on order '||coalesce(new.public_reference,new.reference),new.id)
   on conflict do nothing;
  end if;
 elsif new.payment_status in ('partially_refunded','refunded') and old.payment_status in ('paid','partially_refunded') then
  select -coalesce(sum(points),0)::integer into prior from loyalty_ledger where order_id=new.id and reason like 'Refund reversal:%';
  select coalesce(sum(amount),0)::bigint into points from refunds where order_id=new.id and status='processed';
  target:=case when new.payment_status='refunded' then (select coalesce(sum(points),0)::integer from loyalty_ledger where order_id=new.id and points>0)
    else floor((select coalesce(sum(points),0)::numeric from loyalty_ledger where order_id=new.id and points>0)*least(points,new.total)::numeric/greatest(new.total,1))::integer end;
  if target>prior then
   insert into loyalty_ledger(customer_id,points,reason,order_id)
   values(new.user_id,-(target-prior),'Refund reversal: order '||coalesce(new.public_reference,new.reference),new.id);
  end if;
  select coalesce(sum(points),0)::integer into spent_prior from loyalty_ledger where order_id=new.id and reason like 'Refund points restored:%';
  spent_target:=case when new.payment_status='refunded' then new.loyalty_points_redeemed
    else floor(new.loyalty_points_redeemed::numeric*least(points,new.total)::numeric/greatest(new.total,1))::integer end;
  if spent_target>spent_prior then
    insert into loyalty_ledger(customer_id,points,reason,order_id)
    values(new.user_id,spent_target-spent_prior,'Refund points restored: order '||coalesce(new.public_reference,new.reference),new.id);
  end if;
 end if;
 return new;
end $$;
create trigger award_order_loyalty_after_payment
after update of payment_status on public.orders for each row execute function public.award_order_loyalty();
revoke all on function public.award_order_loyalty() from public,anon,authenticated;

create function public.admin_adjust_loyalty(p_actor uuid,p_customer uuid,p_points integer,p_reason text,p_request uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not exists(select 1 from staff_roles where user_id=p_actor and role in ('owner','admin')) then raise exception 'FORBIDDEN'; end if;
 if p_points=0 or abs(p_points)>1000000 or length(trim(coalesce(p_reason,'')))<3 or length(p_reason)>250 or p_request is null then raise exception 'LOYALTY_ADJUSTMENT_INVALID'; end if;
 perform 1 from profiles where id=p_customer for update;
 if not found then raise exception 'CUSTOMER_NOT_FOUND'; end if;
 if p_points<0 and (select coalesce(sum(points),0) from loyalty_ledger where customer_id=p_customer and (expires_at is null or expires_at>now())) < abs(p_points) then raise exception 'LOYALTY_BALANCE_LOW'; end if;
 insert into loyalty_ledger(customer_id,points,reason,actor,request_id)
 values(p_customer,p_points,trim(p_reason),p_actor,p_request);
end $$;
revoke all on function public.admin_adjust_loyalty(uuid,uuid,integer,text,uuid) from public,anon,authenticated;
grant execute on function public.admin_adjust_loyalty(uuid,uuid,integer,text,uuid) to service_role;

commit;
