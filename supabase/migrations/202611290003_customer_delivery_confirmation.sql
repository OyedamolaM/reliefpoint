-- Customers confirm delivery after receipt; staff verify pickup codes at handover.
begin;

create table public.delivery_confirmation_codes (
  order_id uuid primary key references public.orders on delete cascade,
  code_hash text check(code_hash is null or code_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  attempts integer not null default 0 check(attempts between 0 and 5),
  confirmed_at timestamptz,
  confirmation_request uuid unique,
  check((confirmed_at is null and code_hash is not null) or (confirmed_at is not null and code_hash is null))
);
alter table public.delivery_confirmation_codes enable row level security;
revoke all on public.delivery_confirmation_codes from public,anon,authenticated;
grant all on public.delivery_confirmation_codes to service_role;

create function public.guard_order_delivery_confirmation() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.fulfillment_status='delivered'
     and old.fulfillment_status is distinct from 'delivered'
     and not exists(
       select 1 from public.delivery_confirmation_codes c
       where c.order_id=new.id and c.confirmed_at is not null
     ) then
    raise exception 'CUSTOMER_CONFIRMATION_REQUIRED';
  end if;
  return new;
end $$;
revoke all on function public.guard_order_delivery_confirmation() from public,anon,authenticated;
create trigger order_delivery_confirmation_required
before update of fulfillment_status on public.orders
for each row execute function public.guard_order_delivery_confirmation();

-- Keep delivery status changes and customer OTP emails in one transaction.
create function public.update_order_tracking_with_confirmation(
  p_order uuid,p_status text,p_note text,p_courier text,p_tracking text,p_estimate text,
  p_actor uuid,p_request uuid,p_code_hash text,p_code text
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare current_status text; v_event_id uuid; v_is_pickup boolean; v_issue_pickup boolean; v_note text; v_update_status text;
begin
  select fulfillment_status,coalesce(zone_snapshot->>'fulfillment_method','delivery')='pickup'
    into current_status,v_is_pickup from public.orders where id=p_order for update;
  if current_status is null then raise exception 'ORDER_UNAVAILABLE'; end if;
  if p_status='pickup_ready' and not v_is_pickup then raise exception 'PICKUP_ONLY'; end if;
  if p_status='delivered' and v_is_pickup then raise exception 'PICKUP_CODE_REQUIRED'; end if;
  v_issue_pickup:=v_is_pickup and p_status='pickup_ready';
  v_update_status:=case when v_issue_pickup then 'processing' else p_status end;
  v_note:=case when v_issue_pickup
    then 'Ready for pickup'||case when length(trim(coalesce(p_note,'')))>0 then ': '||trim(p_note) else '' end
    else p_note end;
  if exists(select 1 from public.delivery_events where request_id=p_request) then
    perform public.update_order_tracking(p_order,v_update_status,v_note,p_courier,p_tracking,p_estimate,p_actor,p_request);
    return;
  end if;

  if (p_status='dispatched' and current_status in ('processing','dispatched')) or v_issue_pickup then
    if p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$' or p_code is null or p_code !~ '^[0-9]{6}$' then
      raise exception 'DELIVERY_CODE_REQUIRED';
    end if;
    insert into public.delivery_confirmation_codes(order_id,code_hash,expires_at,attempts,confirmed_at,confirmation_request)
    values(p_order,p_code_hash,now()+interval '7 days',0,null,null)
    on conflict(order_id) do update set code_hash=excluded.code_hash,expires_at=excluded.expires_at,
      attempts=0,confirmed_at=null,confirmation_request=null;
  end if;

  perform public.update_order_tracking(
    p_order,v_update_status,v_note,p_courier,p_tracking,p_estimate,p_actor,p_request
  );

  if (p_status='dispatched' and current_status in ('processing','dispatched')) or v_issue_pickup then
    select id into v_event_id from public.delivery_events where request_id=p_request;
    update public.notification_outbox
      set subject=case when v_issue_pickup then 'Your order is ready for pickup — ReliefPoint Pharmacy' else 'Your order is on its way — ReliefPoint Pharmacy' end,
          body=case when v_issue_pickup then 'Your order is ready for pickup. Your one-time collection code is ' else 'Your order is on its way. Your one-time delivery confirmation code is ' end
            ||p_code||case when v_issue_pickup then '. Show this code to our staff when you collect your order at the pharmacy.' else '. Enter this code on your order page after you receive your order.' end||' The code expires in 7 days.'
      where public.notification_outbox.event_id=v_event_id;
  end if;
end $$;
revoke all on function public.update_order_tracking_with_confirmation(uuid,text,text,text,text,text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.update_order_tracking_with_confirmation(uuid,text,text,text,text,text,uuid,uuid,text,text) to service_role;
alter function public.update_order_tracking_with_confirmation(uuid,text,text,text,text,text,uuid,uuid,text,text) set statement_timeout='10s';

create function public.confirm_customer_delivery(p_order uuid,p_code_hash text,p_request uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders; c public.delivery_confirmation_codes;
begin
  if p_request is null or p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'DELIVERY_CODE_INVALID';
  end if;
  select * into o from public.orders where id=p_order for update;
  if o.id is null then raise exception 'ORDER_UNAVAILABLE'; end if;
  if coalesce(o.zone_snapshot->>'fulfillment_method','delivery')='pickup' then
    raise exception 'DELIVERY_CONFIRMATION_UNAVAILABLE';
  end if;
  if o.fulfillment_status='delivered' then return jsonb_build_object('confirmed',true,'already_confirmed',true); end if;
  if o.fulfillment_status<>'dispatched' then
    raise exception 'DELIVERY_CONFIRMATION_UNAVAILABLE';
  end if;

  select * into c from public.delivery_confirmation_codes where order_id=p_order for update;
  if c.order_id is null or c.confirmed_at is not null or c.expires_at<=now() or c.attempts>=5 then
    return jsonb_build_object('confirmed',false,'reason','CODE_EXPIRED');
  end if;
  if c.code_hash<>p_code_hash then
    update public.delivery_confirmation_codes set attempts=attempts+1 where order_id=p_order;
    return jsonb_build_object('confirmed',false,'reason','CODE_INVALID');
  end if;

  update public.delivery_confirmation_codes set code_hash=null,confirmed_at=now(),confirmation_request=p_request
    where order_id=p_order;
  update public.orders set fulfillment_status='delivered' where id=p_order;
  insert into public.delivery_events(order_id,status,note,request_id)
    values(p_order,'delivered','Customer confirmed receipt',p_request);
  insert into public.notification_outbox(dedupe,email,subject,body,kind,order_id)
    values('delivery-confirmed:'||p_order,o.contact->>'email',
      'Order delivered — ReliefPoint Pharmacy',
      'You confirmed that your order has been delivered. Thank you for choosing ReliefPoint Pharmacy.',
      'order',p_order);
  insert into public.audit_log(actor,action,resource,resource_id)
    values(o.user_id,'customer_delivery_confirmed','orders',p_order::text);
  return jsonb_build_object('confirmed',true,'already_confirmed',false);
end $$;
revoke all on function public.confirm_customer_delivery(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.confirm_customer_delivery(uuid,text,uuid) to service_role;
alter function public.confirm_customer_delivery(uuid,text,uuid) set statement_timeout='10s';

-- Pickup codes are checked by staff while the customer is present at handover.
create function public.confirm_pickup_collection(p_order uuid,p_code_hash text,p_actor uuid,p_request uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders; c public.delivery_confirmation_codes;
begin
  if p_request is null or p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'DELIVERY_CODE_INVALID';
  end if;
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('owner','admin','fulfillment')) then
    raise exception 'FORBIDDEN';
  end if;
  select * into o from public.orders where id=p_order for update;
  if o.id is null then raise exception 'ORDER_UNAVAILABLE'; end if;
  select * into c from public.delivery_confirmation_codes where order_id=p_order for update;
  if o.fulfillment_status='delivered' and c.confirmation_request=p_request then
    return jsonb_build_object('confirmed',true,'already_confirmed',true);
  end if;
  if coalesce(o.zone_snapshot->>'fulfillment_method','delivery')<>'pickup' or o.fulfillment_status<>'processing' then
    raise exception 'PICKUP_CONFIRMATION_UNAVAILABLE';
  end if;
  if c.order_id is null or c.confirmed_at is not null or c.expires_at<=now() or c.attempts>=5 then
    return jsonb_build_object('confirmed',false,'reason','CODE_EXPIRED');
  end if;
  if c.code_hash<>p_code_hash then
    update public.delivery_confirmation_codes set attempts=attempts+1 where order_id=p_order;
    return jsonb_build_object('confirmed',false,'reason','CODE_INVALID');
  end if;
  update public.delivery_confirmation_codes set code_hash=null,confirmed_at=now(),confirmation_request=p_request
    where order_id=p_order;
  update public.orders set fulfillment_status='delivered' where id=p_order;
  insert into public.delivery_events(order_id,status,note,request_id)
    values(p_order,'delivered','Pickup verified at handover',p_request);
  insert into public.notification_outbox(dedupe,email,subject,body,kind,order_id)
    values('pickup-confirmed:'||p_order,o.contact->>'email','Pickup confirmed — ReliefPoint Pharmacy',
      'Your pickup was confirmed at handover. Thank you for choosing ReliefPoint Pharmacy.','order',p_order)
    on conflict(dedupe) do nothing;
  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'pickup_confirmed_by_staff','orders',p_order::text);
  return jsonb_build_object('confirmed',true,'already_confirmed',false);
end $$;
revoke all on function public.confirm_pickup_collection(uuid,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.confirm_pickup_collection(uuid,text,uuid,uuid) to service_role;
alter function public.confirm_pickup_collection(uuid,text,uuid,uuid) set statement_timeout='10s';

commit;
