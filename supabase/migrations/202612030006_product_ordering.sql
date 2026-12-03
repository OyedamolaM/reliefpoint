begin;

alter table public.products
  add column if not exists storefront_order bigint;

with ranked_products as (
  select id, row_number() over (partition by category order by created_at, id) * 100 as position
  from public.products
)
update public.products p
set storefront_order = ranked_products.position
from ranked_products
where p.id = ranked_products.id and p.storefront_order is null;

alter table public.products
  alter column storefront_order set default 100,
  alter column storefront_order set not null;

create index if not exists products_storefront_order
  on public.products(category, storefront_order, id);

create or replace function public.assign_product_storefront_order()
returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if tg_op = 'INSERT' or new.category is distinct from old.category then
    perform pg_advisory_xact_lock(827461093);
    select coalesce(max(p.storefront_order), 0) + 100
      into new.storefront_order
      from public.products p
      where p.category = new.category;
  end if;
  return new;
end $$;

drop trigger if exists products_assign_storefront_order on public.products;
create trigger products_assign_storefront_order
  before insert or update of category on public.products
  for each row execute function public.assign_product_storefront_order();

create or replace view public.catalog with(security_invoker=true) as
 select p.id,p.name,p.slug,p.detail,p.category,p.brand,
 coalesce(p.discount_price_kobo,p.price_kobo) as price_kobo,
 p.image,p.image_alt,p.directions,p.storage,p.prescription,p.deal,p.active,p.created_at,p.updated_at,p.fts,
 coalesce((select sum(b.quantity-b.reserved) from public.inventory_batches b where b.product_id=p.id and b.expires_on>current_date),0)::integer as available,
 p.price_kobo as regular_price_kobo,p.in_stock,s.name as subcategory,p.subcategory_id,p.storefront_order
 from public.products p
 left join public.category_subcategories s on s.id=p.subcategory_id;

create or replace function public.search_catalog(
  p_query text,
  p_category text default 'All',
  p_max bigint default null,
  p_stock boolean default false,
  p_deals boolean default false,
  p_sort text default 'featured',
  p_page integer default 0,
  p_subcategory text default ''
) returns setof public.catalog language sql stable security invoker set search_path=public,pg_temp as $$
 select c.* from public.catalog c
 where c.active and (p_category='All' or c.category=p_category)
 and (coalesce(p_subcategory,'')='' or c.subcategory=p_subcategory)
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
revoke all on function public.search_catalog(text,text,bigint,boolean,boolean,text,integer,text) from public,anon,authenticated;
grant execute on function public.search_catalog(text,text,bigint,boolean,boolean,text,integer,text) to service_role;

create or replace function public.move_product_order(p_id uuid, p_direction text, p_actor uuid)
returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  current_product public.products;
  neighbor public.products;
begin
  if not exists (
    select 1 from public.staff_roles
    where user_id=p_actor and role in ('owner','admin','pharmacist')
  ) then raise exception 'FORBIDDEN'; end if;
  if p_direction not in ('up','down') then raise exception 'PRODUCT_ORDER_INVALID'; end if;

  perform pg_advisory_xact_lock(827461093);
  select * into current_product from public.products where id=p_id for update;
  if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;

  if p_direction='up' then
    select * into neighbor from public.products
      where category=current_product.category
        and (storefront_order,id)<(current_product.storefront_order,current_product.id)
      order by storefront_order desc,id desc limit 1 for update;
  else
    select * into neighbor from public.products
      where category=current_product.category
        and (storefront_order,id)>(current_product.storefront_order,current_product.id)
      order by storefront_order,id limit 1 for update;
  end if;
  if not found then return false; end if;

  update public.products
    set storefront_order=case id
      when current_product.id then neighbor.storefront_order
      when neighbor.id then current_product.storefront_order
    end,
    updated_at=now()
    where id in (current_product.id,neighbor.id);

  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'product_order_changed','products',current_product.id::text);
  return true;
end $$;
revoke all on function public.move_product_order(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.move_product_order(uuid,text,uuid) to service_role;
alter function public.move_product_order(uuid,text,uuid) set statement_timeout='10s';

commit;
