begin;

-- Paystack can collect its verified processing fee from the customer in addition
-- to the order amount. Keep a payment only when the charged amount is either the
-- exact order total (merchant absorbs the fee) or nets to that total after fees.
create or replace function public.settle_payment(
  p_reference text,
  p_amount bigint,
  p_currency text,
  p_provider text,
  p_fee bigint,
  p_test boolean
) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  o orders;
  r record;
  enough boolean := true;
  take_qty integer;
  amount_matches boolean;
begin
  select * into o from orders where reference=p_reference for update;
  if o.id is null then raise exception 'ORDER_UNAVAILABLE'; end if;
  if o.payment_status in ('paid','partially_refunded','refunded','review') then return to_jsonb(o); end if;

  amount_matches := o.total=p_amount
    or (p_amount>o.total and p_fee>=0 and abs((p_amount-p_fee)-o.total)<=2);
  if not amount_matches or p_currency<>'NGN' or o.test_mode<>p_test then
    update orders set payment_status='review',fulfillment_status='exception',provider_id=p_provider where id=o.id returning * into o;
    update payments set provider_status='success',received_amount=p_amount,provider_fee=p_fee,verified_at=now() where reference=p_reference;
    return to_jsonb(o);
  end if;

  if o.reservation_released and not o.allow_stock_shortfall then
    for r in select sr.*,b.quantity-b.reserved as available,b.expires_on
      from stock_reservations sr join inventory_batches b on b.id=sr.batch_id
      where order_id=o.id order by batch_id for update of b loop
      if r.available<r.quantity or r.expires_on<=current_date then enough:=false; end if;
    end loop;
  end if;
  if o.fulfillment_status='cancelled' or (not o.allow_stock_shortfall and exists(
    select 1 from stock_reservations expiry_reservation
    join inventory_batches b on b.id=expiry_reservation.batch_id
    where expiry_reservation.order_id=o.id and b.expires_on<=current_date
  )) then enough:=false; end if;

  if enough then
    for r in select sr.*,b.product_id,b.quantity as held_quantity,b.reserved as held_reserved,b.expires_on
      from stock_reservations sr join inventory_batches b on b.id=sr.batch_id
      where sr.order_id=o.id order by sr.batch_id for update of b loop
      take_qty:=r.quantity;
      if o.allow_stock_shortfall then
        take_qty:=case when r.expires_on<=current_date then 0
          when o.reservation_released then least(r.quantity,greatest(r.held_quantity-r.held_reserved,0)) else r.quantity end;
      end if;
      update inventory_batches set quantity=quantity-take_qty,
        reserved=reserved-case when o.reservation_released then 0 else r.quantity end where id=r.batch_id;
      if take_qty>0 then
        insert into inventory_movements(batch_id,quantity,reason) values(r.batch_id,-take_qty,'Payment '||o.reference);
      end if;
      if o.allow_stock_shortfall and take_qty<r.quantity then
        update order_items set stock_shortfall=stock_shortfall+r.quantity-take_qty
          where order_id=o.id and product_id=r.product_id;
      end if;
    end loop;
  end if;

  update orders set payment_status=case when enough then 'paid' else 'review' end,
    stock_committed=enough,provider_id=p_provider,
    fulfillment_status=case when not enough then 'exception'
      when needs_prescription and prescription_status<>'approved' then 'prescription_review' else 'ready' end
    where id=o.id returning * into o;
  update payments set provider_status='success',received_amount=p_amount,provider_fee=p_fee,verified_at=now()
    where reference=p_reference;
  insert into notification_outbox(dedupe,email,subject,body)
    values('paid:'||o.id,o.contact->>'email','Payment received — ReliefPoint Pharmacy',
      'Payment received for order '||o.reference||'. Amount: NGN '||(o.total::numeric/100)::text||
      '. View your order in your account or request a secure tracking link with your reference and checkout email.'||
      case when o.needs_prescription then ' Pharmacist approval is required before dispatch.' else '' end)
    on conflict(dedupe) do nothing;
  return to_jsonb(o);
end $$;

alter function public.settle_payment(text,bigint,text,text,bigint,boolean) set statement_timeout='10s';

commit;
