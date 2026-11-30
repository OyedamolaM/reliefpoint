begin;

-- Standalone prescription enquiries for customers who do not yet have a product/order.
create table public.prescription_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users on delete set null,
  name text not null check(length(name) between 2 and 100),
  email text not null check(length(email) between 3 and 180),
  phone text not null check(length(phone) between 7 and 30),
  product_name text not null default '' check(length(product_name)<=150),
  request_description text not null check(length(request_description) between 5 and 1500),
  path text unique not null,
  mime text not null check(mime in ('application/pdf','image/jpeg','image/png')),
  status text not null default 'pending' check(status in ('pending','contacted','closed')),
  staff_note text not null default '',
  reviewed_by uuid references auth.users,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.prescription_requests enable row level security;
revoke all on public.prescription_requests from public,anon,authenticated;
grant all on public.prescription_requests to service_role;
create index prescription_requests_queue on public.prescription_requests(status,created_at desc);

create or replace function public.admin_order_records(
 p_resource text, p_query text default '', p_statuses text[] default null,
 p_from timestamptz default null, p_to timestamptz default null, p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if p_resource not in ('orders','prescriptions','refunds') or p_offset < 0 or p_offset > 240000 then raise exception 'INVALID_SEARCH'; end if;
 with records as (
  select o.id,o.created_at,jsonb_build_object('id',o.id,'reference',o.reference,'public_reference',o.public_reference,'contact',o.contact,'total',o.total,'payment_status',o.payment_status,'fulfillment_status',o.fulfillment_status,'prescription_status',o.prescription_status,'created_at',o.created_at,'test_mode',o.test_mode) as row,o.id as order_id
   from orders o where p_resource='orders' and (p_statuses is null or o.payment_status=any(p_statuses))
  union all
  select p.id,p.created_at,to_jsonb(p)-'path',p.order_id from prescriptions p where p_resource='prescriptions'
  union all
  select r.id,r.created_at,to_jsonb(r),r.order_id from refunds r where p_resource='refunds'
  union all
  select pr.id,pr.created_at,jsonb_build_object('id',pr.id,'name',pr.name,'email',pr.email,'phone',pr.phone,'product_name',pr.product_name,'request_description',pr.request_description,'status',pr.status,'mime',pr.mime,'created_at',pr.created_at,'standalone_request',true),null::uuid
   from prescription_requests pr where p_resource='prescriptions'
 ), matching as (
  select r.* from records r left join orders o on o.id=r.order_id
  where (p_from is null or r.created_at>=p_from) and (p_to is null or r.created_at<p_to)
   and (coalesce(p_query,'')='' or
     (r.order_id is not null and (concat_ws(' ',o.reference,o.public_reference,o.contact->>'name',o.contact->>'email',o.contact->>'phone',o.contact->>'address',o.contact->>'state',o.contact->>'lga') ilike '%'||p_query||'%'
       or exists(select 1 from order_items i where i.order_id=o.id and i.name ilike '%'||p_query||'%')))
     or (r.order_id is null and concat_ws(' ',r.row->>'name',r.row->>'email',r.row->>'phone',r.row->>'product_name',r.row->>'request_description') ilike '%'||p_query||'%'))
  order by r.created_at desc,r.id desc offset p_offset limit 25
 ), numbered as (select *,row_number() over(order by created_at desc,id desc) n from matching)
 select jsonb_build_object('rows',coalesce(jsonb_agg(row order by created_at desc,id desc) filter(where n<=24),'[]'::jsonb),'more',count(*)>24) into result from numbered;
 return result;
end $$;
revoke all on function public.admin_order_records(text,text,text[],timestamptz,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.admin_order_records(text,text,text[],timestamptz,timestamptz,integer) to service_role;

alter table public.upload_tickets drop constraint upload_tickets_kind_check;
alter table public.upload_tickets add constraint upload_tickets_kind_check
  check(kind in ('media','prescription','payment','prescription_request'));
alter table public.upload_tickets add column request_metadata jsonb;

commit;
