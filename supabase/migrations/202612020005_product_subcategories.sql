begin;

create table if not exists public.category_subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  created_at timestamptz not null default now()
);
create unique index if not exists category_subcategories_unique_name
  on public.category_subcategories(category_id, lower(name));
create index if not exists category_subcategories_order
  on public.category_subcategories(category_id, lower(name));

alter table public.products
  add column if not exists subcategory_id uuid references public.category_subcategories(id) on delete set null;
create index if not exists products_category_subcategory
  on public.products(category, subcategory_id) where active;

alter table public.category_subcategories enable row level security;
revoke all on public.category_subcategories from public, anon, authenticated;
grant select, insert, update, delete on public.category_subcategories to service_role;

create or replace function public.save_category_subcategories(
  p_category uuid,
  p_names text[],
  p_actor uuid
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare clean_name text; existing_id uuid;
begin
  if not exists(select 1 from public.staff_roles where user_id=p_actor and role in ('owner','admin','pharmacist')) then
    raise exception 'FORBIDDEN';
  end if;
  if not exists(select 1 from public.categories where id=p_category) then
    raise exception 'CATEGORY_UNAVAILABLE';
  end if;
  if cardinality(coalesce(p_names,'{}'::text[])) > 60
    or exists(select 1 from unnest(coalesce(p_names,'{}'::text[])) as n(value) where char_length(trim(value)) not between 2 and 80)
    or (select count(*) from (select lower(trim(value)) from unnest(coalesce(p_names,'{}'::text[])) as n(value) group by 1 having count(*) > 1) duplicate_names) > 0 then
    raise exception 'SUBCATEGORY_INVALID';
  end if;

  foreach clean_name in array coalesce(p_names,'{}'::text[]) loop
    clean_name := trim(clean_name);
    select id into existing_id from public.category_subcategories
      where category_id=p_category and lower(name)=lower(clean_name) for update;
    if existing_id is null then
      insert into public.category_subcategories(category_id,name) values(p_category,clean_name);
    else
      update public.category_subcategories set name=clean_name where id=existing_id;
    end if;
    existing_id := null;
  end loop;

  delete from public.category_subcategories s
    where s.category_id=p_category
      and not exists (
        select 1 from unnest(coalesce(p_names,'{}'::text[])) as n(value)
        where lower(trim(value))=lower(s.name)
      );
  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'category_subcategories_saved','categories',p_category::text);
end $$;
revoke all on function public.save_category_subcategories(uuid,text[],uuid) from public,anon,authenticated;
grant execute on function public.save_category_subcategories(uuid,text[],uuid) to service_role;

drop function if exists public.search_catalog(text,text,bigint,boolean,boolean,text,integer);

create or replace view public.catalog with(security_invoker=true) as
 select p.id,p.name,p.slug,p.detail,p.category,p.brand,
 coalesce(p.discount_price_kobo,p.price_kobo) as price_kobo,
 p.image,p.image_alt,p.directions,p.storage,p.prescription,p.deal,p.active,p.created_at,p.updated_at,p.fts,
 coalesce((select sum(b.quantity-b.reserved) from public.inventory_batches b where b.product_id=p.id and b.expires_on>current_date),0)::integer as available,
 p.price_kobo as regular_price_kobo,p.in_stock,s.name as subcategory,p.subcategory_id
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

create or replace function public.save_category_products(p_id uuid,p_name text,p_products uuid[],p_actor uuid)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare category_id uuid; product_id uuid; matched integer:=0;
begin
 if not exists(select 1 from staff_roles where user_id=p_actor and role in ('owner','admin','pharmacist')) then raise exception 'FORBIDDEN'; end if;
 if p_name is null or length(trim(p_name)) not between 2 and 80 or cardinality(p_products)>500 then raise exception 'CATEGORY_INVALID'; end if;
 perform pg_advisory_xact_lock(827461091);
 for product_id in select id from products where id=any(coalesce(p_products,'{}'::uuid[])) order by id for update loop matched:=matched+1; end loop;
 if matched<>(select count(distinct id) from unnest(coalesce(p_products,'{}'::uuid[])) id) then raise exception 'CATEGORY_PRODUCTS_MISSING'; end if;
 category_id:=save_category(p_id,trim(p_name),p_actor);
 update products set category=trim(p_name),subcategory_id=null,updated_at=now()
   where id=any(coalesce(p_products,'{}'::uuid[])) and category<>trim(p_name);
 insert into audit_log(actor,action,resource,resource_id) values(p_actor,'category_products_saved','categories',category_id::text);
 return category_id;
end $$;
revoke all on function public.save_category_products(uuid,text,uuid[],uuid) from public,anon,authenticated;
grant execute on function public.save_category_products(uuid,text,uuid[],uuid) to service_role;
alter function public.save_category_products(uuid,text,uuid[],uuid) set statement_timeout='10s';

commit;
