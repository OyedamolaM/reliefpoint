begin;

create or replace function public.reorder_categories(p_ids uuid[], p_actor uuid)
returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare category_count integer;
begin
  if not exists(
    select 1 from public.staff_roles
    where user_id=p_actor and role in ('owner','admin','pharmacist')
  ) then raise exception 'FORBIDDEN'; end if;

  if cardinality(p_ids) not between 1 and 1000
     or cardinality(p_ids) <> (select count(distinct id) from unnest(p_ids) as item(id)) then
    raise exception 'CATEGORY_ORDER_INVALID';
  end if;

  perform pg_advisory_xact_lock(827461092);
  select count(*) into category_count from public.categories;
  if category_count <> cardinality(p_ids)
     or exists(select 1 from unnest(p_ids) as item(id) left join public.categories c on c.id=item.id where c.id is null) then
    raise exception 'CATEGORY_ORDER_STALE';
  end if;

  update public.categories c
    set navigation_order=ordered.position - 1
    from unnest(p_ids) with ordinality as ordered(id,position)
    where c.id=ordered.id;

  insert into public.audit_log(actor,action,resource,resource_id)
    values(p_actor,'category_order_saved','categories','all');
end $$;

revoke all on function public.reorder_categories(uuid[],uuid) from public,anon,authenticated;
grant execute on function public.reorder_categories(uuid[],uuid) to service_role;

commit;
