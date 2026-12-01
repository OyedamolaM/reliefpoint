begin;

-- Update saved customer-facing policy text without overwriting other business settings.
update public.settings
set public_data = (
  select coalesce(jsonb_object_agg(key,
    case when jsonb_typeof(value) = 'string' then
      to_jsonb(replace(replace(value #>> '{}', '+234 706 784 1607', '+234 706 589 9908'), '+2347067841607', '+234 706 589 9908'))
    else value end
  ), '{}'::jsonb)
  from jsonb_each(public_data)
)
where id = true and jsonb_typeof(public_data) = 'object';

-- New receipt snapshots show the current pharmacy contact number. Existing receipts remain immutable.
create or replace function public.capture_receipt(p_order uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders; p payments; business jsonb; method text; lines jsonb; breakdown jsonb;
begin
 select * into o from orders where id=p_order;
 select * into p from payments where order_id=p_order;
 if o.payment_status not in ('paid','partially_refunded','refunded') or p.verified_at is null
    or p.provider_status<>'success' or p.received_amount<>o.total then return; end if;
 select public_data into business from settings where id=true;
 select coalesce(jsonb_agg(jsonb_build_object('name',name,'quantity',quantity,'price_kobo',price_kobo) order by id),'[]'::jsonb)
 into lines from order_items where order_id=p_order;
 select m.method into method from manual_payments m where m.order_id=p_order;
 select coalesce(jsonb_agg(jsonb_build_object('method',parts.method,'amount',parts.amount) order by parts.position),'[]'::jsonb)
 into breakdown from manual_payment_parts parts join manual_payments m on m.id=parts.payment_id where m.order_id=p_order;
 insert into receipts(order_id,number,document) values(p_order,replace(o.public_reference,'RP-','RCP-'),jsonb_build_object(
   'version',1,'number',replace(o.public_reference,'RP-','RCP-'),'reference',o.public_reference,'paid_at',p.verified_at,
   'business',jsonb_build_object('name','Relief Point Pharmacy','address',coalesce(business->>'address',''),
     'email','support@reliefpointpharmacy.com','phone','+234 706 589 9908'),
   'customer',jsonb_build_object('name',o.contact->>'name','email',o.contact->>'email','phone',o.contact->>'phone','address',o.contact->>'address'),
   'items',lines,'subtotal',o.subtotal,'delivery',o.delivery,'processing',o.processing,'total',o.total,
   'method',coalesce(method,o.payment_method),'payments',breakdown,'currency','NGN','test_mode',o.test_mode
 )) on conflict(order_id) do nothing;
end $$;

commit;
