-- Staff-controlled availability: recorded quantities do not limit new purchases.
begin;
alter table public.products add column in_stock boolean not null default false;
-- Preserve existing stock labels when upgrading; staff may now change them independently.
update public.products p set in_stock=exists(select 1 from public.inventory_batches b where b.product_id=p.id and b.expires_on>current_date and b.quantity>b.reserved);
alter table public.products alter column in_stock set default true;
alter table public.orders add column allow_stock_shortfall boolean not null default false;
alter table public.order_items add column stock_shortfall integer not null default 0 check(stock_shortfall between 0 and quantity);

create or replace view public.catalog with(security_invoker=true) as
 select p.id,p.name,p.slug,p.detail,p.category,p.brand,
 coalesce(p.discount_price_kobo,p.price_kobo) as price_kobo,
 p.image,p.image_alt,p.directions,p.storage,p.prescription,p.deal,p.active,p.created_at,p.updated_at,p.fts,
 coalesce((select sum(b.quantity-b.reserved) from public.inventory_batches b where b.product_id=p.id and b.expires_on>current_date),0)::integer as available,
 p.price_kobo as regular_price_kobo,p.in_stock
 from public.products p;

create or replace function public.calculate_quote(p_items jsonb,p_zone uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare s settings; z shipping_zones; i record; p record; sub bigint:=0; shipping bigint; base bigint; lo bigint; hi bigint; mid bigint; fee bigint; rx boolean:=false;
begin
 select * into s from settings where id; select * into z from shipping_zones where id=p_zone and active;
 if z.id is null then raise exception 'DELIVERY_UNAVAILABLE'; end if;
 if jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>50 then raise exception 'INVALID_BASKET'; end if;
 if (select count(*) from jsonb_array_elements(p_items))<>(select count(distinct value->>'id') from jsonb_array_elements(p_items)) then raise exception 'INVALID_BASKET'; end if;
 for i in select * from jsonb_to_recordset(p_items) as x(id uuid,quantity integer) loop
  if i.quantity<1 or i.quantity>99 then raise exception 'INVALID_BASKET'; end if;
  select * into p from catalog where id=i.id and active;
  if p.id is null or not p.in_stock then raise exception 'STOCK_UNAVAILABLE'; end if;
  sub:=sub+p.price_kobo*i.quantity; rx:=rx or p.prescription;
 end loop;
 shipping:=case when z.free_over_kobo is not null and sub>=z.free_over_kobo then 0 else z.fee_kobo end;
 base:=sub+shipping; lo:=base; hi:=least(base+s.fee_cap,s.fee_threshold-1);
 if base<s.fee_threshold then
  while lo<hi loop mid:=(lo+hi)/2; fee:=least(s.fee_cap,ceil(mid*s.fee_rate::numeric/10000)::bigint); if mid-fee>=base then hi:=mid; else lo:=mid+1; end if; end loop;
  fee:=least(s.fee_cap,ceil(lo*s.fee_rate::numeric/10000)::bigint);
  if lo-fee>=base then return jsonb_build_object('subtotal',sub,'delivery',shipping,'processing',lo-base,'total',lo,'prescription',rx,'eta',z.estimate); end if;
 end if;
 lo:=greatest(base,s.fee_threshold); hi:=base+s.fee_cap;
 while lo<hi loop mid:=(lo+hi)/2; fee:=least(s.fee_cap,ceil(mid*s.fee_rate::numeric/10000)::bigint+case when mid>=s.fee_threshold then s.fee_fixed else 0 end); if mid-fee>=base then hi:=mid; else lo:=mid+1; end if; end loop;
 return jsonb_build_object('subtotal',sub,'delivery',shipping,'processing',lo-base,'total',lo,'prescription',rx,'eta',z.estimate);
end $$;

create or replace function public.begin_checkout(p_input jsonb,p_user uuid,p_guest text,p_test boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare q jsonb; o orders; s settings; i record; b record; left_qty integer; take_qty integer; p products;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_input->>'request_id',0));
 select * into o from orders where request_id=(p_input->>'request_id')::uuid;
 if o.id is not null then
  if (p_user is not null and o.user_id=p_user) or (p_guest is not null and o.guest_hash=p_guest) then return to_jsonb(o); end if;
  raise exception 'ORDER_UNAVAILABLE';
 end if;
 select * into s from settings where id;
 if not s.checkout_enabled or (not p_test and (not s.launch_approved or s.worker_last_success is null or s.worker_last_success<now()-interval '10 minutes' or coalesce(s.public_data->>'privacy_text','')='' or coalesce(s.public_data->>'shipping_text','')='' or coalesce(s.public_data->>'refund_text','')='' or s.refund_fee_policy is null or s.prescription_retention_days is null or coalesce(s.public_data->>'address','')='' or coalesce(s.public_data->>'opening_hours','')='' or coalesce(s.public_data->>'pcn_logo','')='')) then raise exception 'CHECKOUT_UNAVAILABLE'; end if;
 -- Consistent product lock order serializes stock allocation across concurrent carts.
 perform id from products where id in(select (value->>'id')::uuid from jsonb_array_elements(p_input->'items')) order by id for update;
 q:=calculate_quote(p_input->'items',(p_input->>'zone_id')::uuid);
 insert into orders(reference,request_id,user_id,guest_hash,contact,zone_snapshot,subtotal,delivery,processing,total,fee_snapshot,needs_prescription,prescription_status,test_mode,allow_stock_shortfall)
 values('RP-'||replace(gen_random_uuid()::text,'-',''),(p_input->>'request_id')::uuid,p_user,p_guest,p_input->'contact',(select to_jsonb(z) from shipping_zones z where id=(p_input->>'zone_id')::uuid),(q->>'subtotal')::bigint,(q->>'delivery')::bigint,(q->>'processing')::bigint,(q->>'total')::bigint,jsonb_build_object('rate',s.fee_rate,'fixed',s.fee_fixed,'threshold',s.fee_threshold,'cap',s.fee_cap),(q->>'prescription')::boolean,case when (q->>'prescription')::boolean then 'awaiting_upload' else 'not_required' end,p_test,true) returning * into o;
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

create or replace function public.create_admin_order(p_actor uuid,p_input jsonb,p_guest text,p_token_hash text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare q jsonb; o orders; i record; b record; left_qty integer; take_qty integer; p products;
begin
 if not exists(select 1 from staff_roles where user_id=p_actor and role in ('owner','admin')) then raise exception 'FORBIDDEN'; end if;
 if p_guest is null or length(p_guest)<>64 or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_INPUT'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_input->>'request_id',0));
 select * into o from orders where request_id=(p_input->>'request_id')::uuid;
 if o.id is not null then
  if o.created_by=p_actor and o.guest_hash=p_guest then return to_jsonb(o) || jsonb_build_object('link_expires_at',(select expires_at from tracking_tokens where hash=p_token_hash and order_id=o.id)); end if;
  raise exception 'ORDER_UNAVAILABLE';
 end if;
 -- Consistent product lock order serializes stock allocation across concurrent carts.
 perform id from products where id in(select (value->>'id')::uuid from jsonb_array_elements(p_input->'items')) order by id for update;
 q:=calculate_quote(p_input->'items',(p_input->>'zone_id')::uuid);
 insert into orders(reference,request_id,user_id,guest_hash,contact,zone_snapshot,subtotal,delivery,processing,total,fee_snapshot,needs_prescription,prescription_status,test_mode,created_by,payment_method,allow_stock_shortfall)
 values('RP-'||replace(gen_random_uuid()::text,'-',''),(p_input->>'request_id')::uuid,null,p_guest,p_input->'contact',(select to_jsonb(z) from shipping_zones z where id=(p_input->>'zone_id')::uuid),(q->>'subtotal')::bigint,(q->>'delivery')::bigint,0,(q->>'subtotal')::bigint+(q->>'delivery')::bigint,'{"collection":"manual","rate":0,"fixed":0,"cap":0}'::jsonb,(q->>'prescription')::boolean,case when (q->>'prescription')::boolean then 'awaiting_upload' else 'not_required' end,false,p_actor,'manual_pending',true) returning * into o;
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
 insert into tracking_tokens(hash,order_id,expires_at) values(p_token_hash,o.id,now()+interval '30 minutes');
 insert into audit_log(actor,action,resource,resource_id) values(p_actor,'admin_order_created','orders',o.id::text);
 return to_jsonb(o) || jsonb_build_object('link_expires_at',now()+interval '30 minutes');
end $$;

create or replace function public.settle_payment(p_reference text,p_amount bigint,p_currency text,p_provider text,p_fee bigint,p_test boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders; r record; enough boolean:=true; take_qty integer; begin
 select * into o from orders where reference=p_reference for update;
 if o.id is null then raise exception 'ORDER_UNAVAILABLE'; end if;
 if o.payment_status in ('paid','partially_refunded','refunded','review') then return to_jsonb(o); end if;
 if o.total<>p_amount or p_currency<>'NGN' or o.test_mode<>p_test then
  update orders set payment_status='review',fulfillment_status='exception',provider_id=p_provider where id=o.id returning * into o;
  update payments set provider_status='success',received_amount=p_amount,provider_fee=p_fee,verified_at=now() where reference=p_reference;
  return to_jsonb(o);
 end if;
 if o.reservation_released and not o.allow_stock_shortfall then
  -- Late payments do not reuse reservations that may now belong to another order.
  for r in select sr.*,b.quantity-b.reserved as available,b.expires_on from stock_reservations sr join inventory_batches b on b.id=sr.batch_id where order_id=o.id order by batch_id for update of b loop
   if r.available<r.quantity or r.expires_on<=current_date then enough:=false; end if;
  end loop;
 end if;
 if o.fulfillment_status='cancelled' or (not o.allow_stock_shortfall and exists(select 1 from stock_reservations expiry_reservation join inventory_batches b on b.id=expiry_reservation.batch_id where expiry_reservation.order_id=o.id and b.expires_on<=current_date)) then enough:=false; end if;
 if enough then
  for r in select sr.*,b.product_id,b.quantity as held_quantity,b.reserved as held_reserved,b.expires_on
   from stock_reservations sr join inventory_batches b on b.id=sr.batch_id where sr.order_id=o.id order by sr.batch_id for update of b loop
   take_qty:=r.quantity;
   if o.allow_stock_shortfall then
    take_qty:=case when r.expires_on<=current_date then 0
     when o.reservation_released then least(r.quantity,greatest(r.held_quantity-r.held_reserved,0)) else r.quantity end;
   end if;
   update inventory_batches set quantity=quantity-take_qty,reserved=reserved-case when o.reservation_released then 0 else r.quantity end where id=r.batch_id;
   if take_qty>0 then insert into inventory_movements(batch_id,quantity,reason) values(r.batch_id,-take_qty,'Payment '||o.reference); end if;
   if o.allow_stock_shortfall and take_qty<r.quantity then
    update order_items set stock_shortfall=stock_shortfall+r.quantity-take_qty where order_id=o.id and product_id=r.product_id;
   end if;
  end loop;
 end if;
 update orders set payment_status=case when enough then 'paid' else 'review' end,stock_committed=enough,provider_id=p_provider,fulfillment_status=case when not enough then 'exception' when needs_prescription and prescription_status<>'approved' then 'prescription_review' else 'ready' end where id=o.id returning * into o;
 update payments set provider_status='success',received_amount=p_amount,provider_fee=p_fee,verified_at=now() where reference=p_reference;
 insert into notification_outbox(dedupe,email,subject,body) values('paid:'||o.id,o.contact->>'email','Payment received — ReliefPoint Pharmacy','Payment received for order '||o.reference||'. Amount: NGN '||(o.total::numeric/100)::text||'. View your order in your account or request a secure tracking link with your reference and checkout email.'||case when o.needs_prescription then ' Pharmacist approval is required before dispatch.' else '' end) on conflict(dedupe) do nothing;
 return to_jsonb(o);
end $$;

create or replace function public.update_order_tracking(p_order uuid,p_status text,p_note text,p_courier text,p_tracking text,p_estimate text,p_actor uuid,p_request uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders; event delivery_events;
begin
 if not exists(select 1 from staff_roles where user_id=p_actor and role in ('owner','admin','fulfillment')) then raise exception 'FORBIDDEN'; end if;
 if p_request is null or p_status is null or p_status not in ('processing','dispatched','delivered')
   or length(coalesce(p_note,''))>1000 or length(coalesce(p_courier,''))>100 or length(coalesce(p_tracking,''))>200 or length(coalesce(p_estimate,''))>200 then raise exception 'TRACKING_INVALID'; end if;
 select * into o from orders where id=p_order for update;
 if o.id is null then raise exception 'ORDER_UNAVAILABLE'; end if;
 select * into event from delivery_events where request_id=p_request;
 if event.id is not null then
   if event.order_id<>p_order or event.status<>p_status or event.note<>coalesce(p_note,'') or coalesce(event.courier,'')<>coalesce(p_courier,'')
      or coalesce(event.tracking_reference,'')<>coalesce(p_tracking,'') or event.estimated_delivery<>coalesce(p_estimate,'') then raise exception 'TRACKING_CONFLICT'; end if;
   return;
 end if;
 if o.payment_status not in ('paid','partially_refunded') or o.fulfillment_status in ('cancelled','exception')
    or (exists(select 1 from order_items where order_id=p_order and prescription and cancelled_quantity<quantity) and o.prescription_status<>'approved') then raise exception 'ORDER_ON_HOLD'; end if;
 if o.zone_snapshot->>'fulfillment_method'='pickup' and p_status='dispatched' then raise exception 'DELIVERY_SEQUENCE'; end if;
 if not ((o.zone_snapshot->>'fulfillment_method'='pickup' and o.fulfillment_status='processing' and p_status='delivered') or (o.fulfillment_status='ready' and p_status='processing') or (o.fulfillment_status='processing' and p_status in ('processing','dispatched'))
    or (o.fulfillment_status='dispatched' and p_status in ('dispatched','delivered')) or (o.fulfillment_status='delivered' and p_status='delivered')) then raise exception 'DELIVERY_SEQUENCE'; end if;
 if o.fulfillment_status=p_status and exists(select 1 from delivery_events where order_id=p_order and status=p_status) and length(trim(coalesce(p_note,'')||coalesce(p_estimate,'')||coalesce(p_courier,'')||coalesce(p_tracking,'')))=0 then raise exception 'TRACKING_EMPTY'; end if;
 if not o.allow_stock_shortfall and p_status in ('processing','dispatched') and exists(select 1 from stock_reservations r join inventory_batches b on b.id=r.batch_id join order_items i on i.order_id=r.order_id and i.product_id=b.product_id where r.order_id=o.id and i.cancelled_quantity<i.quantity and b.expires_on<=current_date) then raise exception 'ORDER_ON_HOLD'; end if;
 update orders set fulfillment_status=p_status where id=p_order;
 insert into delivery_events(order_id,status,note,courier,tracking_reference,estimated_delivery,request_id)
 values(p_order,p_status,coalesce(p_note,''),coalesce(p_courier,''),coalesce(p_tracking,''),coalesce(p_estimate,''),p_request) returning * into event;
 insert into notification_outbox(dedupe,email,subject,body,kind,order_id,event_id)
 values('delivery:'||p_order||':'||event.id,o.contact->>'email','Delivery update — ReliefPoint Pharmacy','Your delivery has an update. View your order for details.','delivery',p_order,event.id);
 insert into audit_log(actor,action,resource,resource_id) values(p_actor,'tracking_updated','orders',p_order::text);
end $$;

-- Partial words match names, categories, brands and product details (including ingredients).
create or replace function public.search_catalog(p_query text, p_category text default 'All', p_max bigint default null,
 p_stock boolean default false, p_deals boolean default false, p_sort text default 'featured', p_page integer default 0)
returns setof public.catalog language sql stable security invoker set search_path=public,pg_temp as $$
 select c.* from catalog c
 where c.active and (p_category='All' or c.category=p_category)
 and (p_max is null or c.price_kobo<=p_max)
 and (not p_stock or c.in_stock) and (not p_deals or c.deal)
 and not exists (
   select 1 from regexp_split_to_table(lower(left(trim(p_query),100)), '\s+') word
   where word<>'' and strpos(lower(c.name||' '||c.category||' '||c.brand||' '||c.detail),word)=0
 )
 order by
 case when p_sort='featured' then
   case when lower(c.name)=lower(trim(p_query)) then 0
        when strpos(lower(c.name),lower(trim(p_query)))=1 then 1
        when strpos(lower(c.name),lower(trim(p_query)))>0 then 2
        else 3 end end,
 case when p_sort='price-low' then c.price_kobo end asc,
 case when p_sort='price-high' then c.price_kobo end desc,
 case when p_sort='name' then c.name end asc,
 c.deal desc,c.name,c.id
 limit 21 offset greatest(0,least(10000,p_page))*20;
$$;
revoke all on function public.search_catalog(text,text,bigint,boolean,boolean,text,integer) from public,anon,authenticated;
grant execute on function public.search_catalog(text,text,bigint,boolean,boolean,text,integer) to service_role;

-- Replaced functions retain their existing private execute permissions and timeouts.
commit;
